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
type Packed = Omit<SavedAlbum, 'addedAt'> & { id: string; addedAt?: number }

// Always in the same order, so two copies of the same albums are the same text.
function pack(albums: Map<string, SavedAlbum>) {
  const packed = [...albums]
    .sort(([a], [b]) => (a < b ? -1 : 1))
    .map(([id, { addedAt, ...rest }]) => {
      const all: Record<string, unknown> = { ...rest, id, ...(addedAt && { addedAt: addedAt.toMillis() }) }
      return Object.fromEntries(Object.entries(all).sort(([a], [b]) => (a < b ? -1 : 1)))
    })
  return JSON.stringify(packed)
}

function unpack(json: string): Map<string, SavedAlbum> {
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
    if (album) albums.set(id, album)
    else albums.delete(id)
    transaction.set(copyRef(db), { json: pack(albums) })
  }
}

// Makes the copy the first time, and fixes it if an album was ever changed some other way, such
// as in the Firebase console. Takes a function that loads the real albums.
export async function repairCopy(db: Firestore, load: () => Promise<Album[]>): Promise<Album[]> {
  const before = jsonIn(await getDoc(copyRef(db)))
  const albums = await load()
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
