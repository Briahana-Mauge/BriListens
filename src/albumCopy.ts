import { doc, getDoc, runTransaction, Timestamp, type DocumentSnapshot, type Firestore } from 'firebase/firestore'
import type { Album, AlbumInput } from './albums.ts'

// One document with every public album in it, so a visit costs a single read instead of one for
// each album. Firebase's free plan allows 50,000 reads a day.
//
// It is saved as text, because Firestore would index every field of every album. Text only
// counts toward the 1 MB limit for a document, which is room for well over 1,000 CDs.
const copyRef = (db: Firestore) => doc(db, 'catalogue', 'all')

// What is saved for an album, without its ID.
export type SavedAlbum = AlbumInput & { addedAt?: Timestamp }
// The copy also says which ones have comments and what visitors rate them, so the collection and
// stats pages can show it for free.
type CopiedAlbum = SavedAlbum & Pick<Album, 'hasComments' | 'visitorAverage'>
type Packed = Omit<CopiedAlbum, 'addedAt'> & { id: string; addedAt?: number }

// Always in the same order, so two copies of the same albums are the same text.
function pack(albums: Map<string, CopiedAlbum>) {
  const packed = [...albums]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, { addedAt, ...rest }]) => {
      const all: Record<string, unknown> = { ...rest, id, ...(addedAt && { addedAt: addedAt.toMillis() }) }
      return Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)))
    })
  return JSON.stringify(packed)
}

function unpack(json: string): Map<string, CopiedAlbum> {
  const packed = JSON.parse(json) as Packed[]
  return new Map(packed.map(({ id, addedAt, ...rest }) => [id, { ...rest, ...(addedAt && { addedAt: Timestamp.fromMillis(addedAt) }) }]))
}

const jsonIn = (saved: DocumentSnapshot) => saved.data()?.json as string | undefined

// Every public album, or null when there is no copy yet.
export async function readCopy(db: Firestore): Promise<Album[] | null> {
  const json = jsonIn(await getDoc(copyRef(db)))
  return json ? [...unpack(json)].map(([id, album]) => ({ ...album, id })) : null
}

// Changes one album in the copy. Runs in the same transaction as the album itself, so a CD I hide
// is gone from both at once. Call this after the transaction's other reads, and before its writes.
export async function openCopy(db: Firestore, transaction: Parameters<Parameters<typeof runTransaction>[1]>[0]) {
  const json = jsonIn(await transaction.get(copyRef(db)))
  return (id: string, album: SavedAlbum | null) => {
    // Without a copy, Admin makes one the next time it loads.
    if (!json) return
    const albums = unpack(json)
    const { hasComments, visitorAverage } = albums.get(id) ?? {}
    if (album) albums.set(id, { ...album, ...(hasComments && { hasComments }), ...(visitorAverage && { visitorAverage }) })
    else albums.delete(id)
    transaction.set(copyRef(db), { json: pack(albums) })
  }
}

// Adds or takes off the mark that an album has comments. Only I can change the copy.
export async function setCommented(db: Firestore, albumId: string, hasComments: boolean) {
  await runTransaction(db, async (transaction) => {
    const json = jsonIn(await transaction.get(copyRef(db)))
    const albums = json ? unpack(json) : null
    const album = albums?.get(albumId)
    if (!albums || !album || Boolean(album.hasComments) === hasComments) return
    const { hasComments: _, ...rest } = album
    albums.set(albumId, hasComments ? { ...rest, hasComments } : rest)
    transaction.set(copyRef(db), { json: pack(albums) })
  })
}

// Saves the visitor average of every public album. Only I can change the copy. Returns false when
// there is no copy to put them in yet.
export async function setAverages(db: Firestore, averageOf: (albumId: string) => Promise<number | null>): Promise<boolean> {
  const before = jsonIn(await getDoc(copyRef(db)))
  if (!before) return false
  const averages = new Map(await Promise.all([...unpack(before).keys()].map(async (id) => [id, await averageOf(id)] as const)))
  await runTransaction(db, async (transaction) => {
    // Read again, in case an album was saved in the meantime.
    const now = jsonIn(await transaction.get(copyRef(db)))
    if (!now) return
    const albums = new Map(
      [...unpack(now)].map(([id, { visitorAverage, ...album }]) => {
        const average = averages.has(id) ? averages.get(id) : visitorAverage
        return [id, { ...album, ...(average && { visitorAverage: average }) }]
      }),
    )
    const json = pack(albums)
    if (json !== now) transaction.set(copyRef(db), { json })
  })
  return true
}

// Makes the copy the first time, and fixes it if an album was ever changed some other way, such
// as in the Firebase console. Takes functions that load the real albums, and the IDs of the ones with comments.
export async function repairCopy(db: Firestore, load: () => Promise<Album[]>, loadCommented: () => Promise<Set<string>>): Promise<Album[]> {
  const before = jsonIn(await getDoc(copyRef(db)))
  const [real, commented] = await Promise.all([load(), loadCommented()])
  // These are only in the copy, so they carry over.
  const old = before ? unpack(before) : new Map<string, CopiedAlbum>()
  const albums = real.map((album) => {
    const visitorAverage = old.get(album.id)?.visitorAverage
    return { ...album, ...(commented.has(album.id) && { hasComments: true }), ...(visitorAverage && { visitorAverage }) }
  })
  const json = pack(new Map(albums.map(({ id, ...album }) => [id, album])))
  if (json !== before) {
    await runTransaction(db, async (transaction) => {
      const now = jsonIn(await transaction.get(copyRef(db)))
      // Something was saved in the meantime, so what was just loaded may be out of date.
      if (now === before) transaction.set(copyRef(db), { json })
    })
  }
  return albums
}
