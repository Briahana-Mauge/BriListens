import {
  arrayUnion,
  collection,
  doc,
  getCountFromServer,
  getDoc,
  getDocs,
  runTransaction,
  Timestamp,
  type Firestore,
  type Transaction,
} from 'firebase/firestore'
import { getCommentedAlbums } from './comments.ts'
import { openCopy, readCopy, repairCopy, setAverages, setCommented, type SavedAlbum } from './albumCopy.ts'
import { compareArtists } from './artists.ts'

export type Explicitness = 'explicit' | 'clean' | 'na'

export interface AlbumInput {
  // Only I can see it. Never saved as a field: these albums are kept in their own collection,
  // which the rules open only for me.
  isPrivate?: boolean
  // A note to myself. Never saved with the album, because anyone can read those. It goes in
  // its own collection, which the rules open only for me.
  ownNote?: string
  // My disc is too scratched to play. Saved beside my notes, so nobody else can read it either.
  doesNotPlay?: boolean
  title: string
  artist: string
  edition: string
  // Commas separate several labels: "LaFace, Arista".
  label: string
  explicitness: Explicitness
  year: number
  // Commas separate several genres, like the labels.
  genre: string
  artworkUrl: string
  myNotes: string
  favorite: boolean
  // For the cover art itself, whatever I think of the music.
  favoriteCover?: boolean
  // Separate names for a CD by more than one artist. Left out when `artist` is enough.
  filterArtists?: string[]
  // Other names this artist has used, for the filter and search. One CD by them is enough.
  otherNames?: string[]
  myRating?: number
  // Full date as YYYY-MM-DD, so sorting it as text puts it in date order.
  releaseDate?: string
  itunesCollectionId?: number
  spotifyAlbumId?: string
  // The number under the barcode, digits only. Text, because many start with 0.
  upc?: string
  // Apple's IDs for songs that are not on my CD.
  hiddenTrackIds?: number[]
  // Apple's IDs for the explicit songs, saved only when I correct Apple's labels.
  explicitTrackIds?: number[]
  // Track numbers for songs Apple has in a different spot, by Apple's track ID.
  trackNumbers?: Record<string, number>
  // The first song of disc 2, disc 3, and so on, by Apple's track ID. 0 means not set.
  // Only needed when Apple lists several discs as one.
  discStarts?: number[]
  // Songs on my CD that Apple does not have. "16. Rock With You" puts one at track 16.
  extraTracks?: string[]
  // Hidden tracks, the secret songs that the back of the CD does not list. Holds Apple's
  // track ID as text, or the title of a song I typed in. Not the same as hiddenTrackIds.
  secretSongs?: string[]
  // My favorite songs on the CD, saved the same way. `favorite` is for the whole album.
  favoriteSongs?: string[]
  // Extra songs that only some versions of the album have, saved the same way.
  bonusSongs?: string[]
  // Ones the CD itself calls special bonus tracks, apart from its other bonus tracks.
  specialBonusSongs?: string[]
  // Titles of explicit songs from extraTracks. Apple's own songs use explicitTrackIds.
  explicitSongs?: string[]
  // Left out for an ordinary single CD.
  discCount?: number
  hasDvd?: boolean
  hasComputerExtras?: boolean
  // My case is missing its printed artwork and liner notes. A reminder only I see.
  needsInserts?: boolean
  // Which of the artist's albums this is: 1 is the debut. Compilations have no number.
  albumNumber?: number
  // A debut that was also the artist's last studio album.
  isOnlyAlbum?: boolean
  // The artist's last studio album. Never on a debut, which is isOnlyAlbum instead.
  isFinalAlbum?: boolean
  isCompilation?: boolean
  // From a movie or show. A CD can be this and a compilation, or have an album number too.
  isSoundtrack?: boolean
  // A Christmas or other holiday CD. Works alongside the other types, like isSoundtrack.
  isHoliday?: boolean
  // Recorded at a concert.
  isLive?: boolean
  // No album number, because it is not a studio album.
  isMixtape?: boolean
}

export interface Album extends AlbumInput {
  id: string
  // At least one comment I approved. Kept only in the combined copy, never with the album.
  hasComments?: boolean
  // What visitors rate it, also kept only in the combined copy. Updated when I open Admin, so the
  // album page asks for the live one.
  visitorAverage?: number
  addedAt?: Timestamp
}

const optional = [
  'favoriteCover',
  'needsInserts',
  'filterArtists',
  'otherNames',
  'myRating',
  'releaseDate',
  'itunesCollectionId',
  'spotifyAlbumId',
  'upc',
  'hiddenTrackIds',
  'explicitTrackIds',
  'trackNumbers',
  'discStarts',
  'extraTracks',
  'secretSongs',
  'favoriteSongs',
  'bonusSongs',
  'specialBonusSongs',
  'explicitSongs',
  'discCount',
  'hasDvd',
  'hasComputerExtras',
  'albumNumber',
  'isOnlyAlbum',
  'isFinalAlbum',
  'isCompilation',
  'isSoundtrack',
  'isHoliday',
  'isLive',
  'isMixtape',
] as const

// "LaFace, Arista" becomes LaFace and Arista. Empty if I have not filled any in.
function splitNames(text: string) {
  return [...new Set(text.split(',').map((name) => name.trim()).filter(Boolean))]
}

export function labelNames(album: Album) {
  return splitNames(album.label)
}

export function genreNames(album: Album) {
  return splitNames(album.genre)
}

// 1 is "Debut", 2 is "Sophomore", 3 is "3rd", and so on.
export function albumNumberName(number: number) {
  if (number === 1) return 'Debut'
  if (number === 2) return 'Sophomore'
  const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
  return number + endings[new Intl.PluralRules('en', { type: 'ordinal' }).select(number)]
}

// For the colored pill on albums with no more after them: gold for only, red for final.
export function lastAlbumName({ isOnlyAlbum, isFinalAlbum }: Pick<Album, 'isOnlyAlbum' | 'isFinalAlbum'>) {
  if (isOnlyAlbum) return 'Only album'
  return isFinalAlbum ? 'Final album' : undefined
}

export type EditionKind = 'deluxe' | 'limited' | 'special'
export type IconKind = EditionKind | 'dvd' | 'cdRom' | 'notes' | 'comments'

// Which icons an edition gets. "Target Limited Edition" counts as limited.
export function editionKinds(edition: string) {
  const kinds: EditionKind[] = ['deluxe', 'limited', 'special']
  return kinds.filter((kind) => new RegExp(`\\b${kind}\\b`, 'i').test(edition))
}

// Every icon a CD gets beside its title.
export function albumIcons(album: Album) {
  const kinds: IconKind[] = editionKinds(album.edition)
  if (album.hasDvd) kinds.push('dvd')
  if (album.hasComputerExtras) kinds.push('cdRom')
  if (album.myNotes?.trim()) kinds.push('notes')
  if (album.hasComments) kinds.push('comments')
  return kinds
}

// What makes this CD special, for the specialty filter. It can have several, or none.
export function specialties(album: Album) {
  const names: string[] = []
  if (album.isCompilation) names.push('Compilation')
  if (album.isHoliday) names.push('Holiday')
  // A compilation can be filtered under several artists without being a joint album.
  if (!album.isCompilation && album.filterArtists && album.filterArtists.length > 1) names.push('Joint album')
  if (album.isLive) names.push('Live')
  if (album.isMixtape) names.push('Mixtape')
  if (album.isSoundtrack) names.push('Soundtrack')
  return names
}

// Says whether I am the one looking. auth.ts sets it, because only it knows who is signed in.
let isOwnerLooking: () => Promise<boolean> = async () => false
export function checkOwnerWith(check: () => Promise<boolean>) {
  isOwnerLooking = check
}

const home = (isPrivate?: boolean) => (isPrivate ? 'privateAlbums' : 'albums')

// Nothing for anyone else. Also nothing until the rules that open it for me are published.
async function ifAllowed<T>(ask: () => Promise<T>, otherwise: T): Promise<T> {
  if (!(await isOwnerLooking())) return otherwise
  try {
    return await ask()
  } catch (caught) {
    if ((caught as { code?: string }).code !== 'permission-denied') throw caught
    console.error(caught)
    return otherwise
  }
}

async function loadFrom(db: Firestore, isPrivate: boolean): Promise<Album[]> {
  const snapshot = await getDocs(collection(db, home(isPrivate)))
  return snapshot.docs.map((item) => ({ ...(item.data() as AlbumInput), id: item.id, ...(isPrivate && { isPrivate }) }))
}

// What only I know about a CD, by album ID.
type OwnInfo = Pick<AlbumInput, 'ownNote' | 'doesNotPlay'>
async function loadOwnInfo(db: Firestore) {
  const snapshot = await getDocs(collection(db, 'privateNotes'))
  return new Map(
    snapshot.docs.map((item): [string, OwnInfo] => {
      const { text, doesNotPlay } = item.data() as { text?: string; doesNotPlay?: boolean }
      return [item.id, { ...(text && { ownNote: text }), ...(doesNotPlay && { doesNotPlay }) }]
    }),
  )
}

// The public ones, from the combined copy when there is one. Fresh reads the real albums, and
// fixes the copy if it does not match.
async function loadPublic(db: Firestore, fresh: boolean): Promise<Album[]> {
  const load = () => loadFrom(db, false)
  try {
    if (fresh) return (await isOwnerLooking()) ? await repairCopy(db, load, () => getCommentedAlbums(db)) : await load()
    return (await readCopy(db)) ?? (await load())
  } catch (caught) {
    // The site still works without the copy.
    console.error(caught)
    return load()
  }
}

async function loadAlbums(db: Firestore, fresh: boolean): Promise<Album[]> {
  const [open, hidden, notes] = await Promise.all([
    loadPublic(db, fresh),
    ifAllowed(() => loadFrom(db, true), []),
    ifAllowed(() => loadOwnInfo(db), new Map<string, OwnInfo>()),
  ])
  const albums = [...open, ...hidden].map((album) => ({ ...album, ...notes.get(album.id) }))
  return albums.sort((a, b) => compareArtists(a, b) || a.year - b.year)
}

// Most pages need every album, so they are kept for a while, and shared as people move around.
const keepFor = 10 * 60 * 1000
const kept = new WeakMap<Firestore, { albums: Promise<Album[]>; until: number }>()

// Fresh skips the kept ones, for Admin.
export async function listAlbums(db: Firestore, { fresh = false } = {}): Promise<Album[]> {
  let current = kept.get(db)
  if (fresh || !current || current.until < Date.now()) {
    current = { albums: loadAlbums(db, fresh), until: Date.now() + keepFor }
    kept.set(db, current)
  }
  try {
    // A copy, so a page that sorts its list does not change everyone else's.
    return [...(await current.albums)]
  } catch (caught) {
    // Tries again next time, instead of remembering the failure.
    if (kept.get(db) === current) kept.delete(db)
    throw caught
  }
}

// So the next page that lists albums asks for them again.
export function forgetAlbums(db: Firestore) {
  kept.delete(db)
}

// The album page calls this whenever it knows if there are comments, so the icon on the collection
// page is right when people go back. When I am the one looking, it is fixed for everyone.
export async function noteComments(db: Firestore, albumId: string, hasComments: boolean) {
  const album = (await kept.get(db)?.albums)?.find(({ id }) => id === albumId)
  if (!album || Boolean(album.hasComments) === hasComments) return
  album.hasComments = hasComments || undefined
  if (await isOwnerLooking()) await setCommented(db, albumId, hasComments)
}

// Puts the visitor averages in the copy, so Stats does not have to ask about every album. Costs a
// read for each one, so at most once an hour. Called when I open Admin.
const averagesKey = 'averagesSavedAt'
export async function refreshAverages(db: Firestore, averageOf: (albumId: string) => Promise<number | null>) {
  if (Date.now() - Number(localStorage.getItem(averagesKey) ?? 0) < 60 * 60 * 1000) return
  if (!(await isOwnerLooking())) return
  if (!(await setAverages(db, averageOf))) return
  localStorage.setItem(averagesKey, String(Date.now()))
  forgetAlbums(db)
}

export async function countAlbums(db: Firestore): Promise<number> {
  const count = async (isPrivate: boolean) => (await getCountFromServer(collection(db, home(isPrivate)))).data().count
  const [open, hidden] = await Promise.all([count(false), ifAllowed(() => count(true), 0)])
  return open + hidden
}

export async function getAlbum(db: Firestore, id: string): Promise<Album | null> {
  const current = kept.get(db)
  if (current && current.until > Date.now()) {
    // Not there could mean it is brand new, so that still asks Firebase.
    const found = (await current.albums.catch(() => [])).find((album) => album.id === id)
    if (found) return found
  }
  const docSnap = await getDoc(doc(db, 'albums', id))
  if (docSnap.exists()) return { ...(docSnap.data() as AlbumInput), id }
  const hidden = await ifAllowed(() => getDoc(doc(db, 'privateAlbums', id)), null)
  return hidden?.exists() ? { ...(hidden.data() as AlbumInput), id, isPrivate: true } : null
}

// Where an album is now, and the note that goes with it.
type Before = Pick<Album, 'isPrivate'> & OwnInfo

// Only when something changed, so nothing is lost if the old ones did not load.
function saveOwnInfo(transaction: Transaction, db: Firestore, id: string, next: OwnInfo, before: OwnInfo = {}) {
  const text = next.ownNote?.trim() ?? ''
  const doesNotPlay = Boolean(next.doesNotPlay)
  if (text === (before.ownNote ?? '') && doesNotPlay === Boolean(before.doesNotPlay)) return
  const ref = doc(db, 'privateNotes', id)
  if (text || doesNotPlay) transaction.set(ref, { ...(text && { text }), ...(doesNotPlay && { doesNotPlay }) })
  else transaction.delete(ref)
}

// Firestore rejects undefined, so empty optional fields are left out.
function withoutEmpty(data: SavedAlbum): SavedAlbum {
  const clean: Record<string, unknown> = { ...data }
  for (const key of optional) if (!clean[key]) delete clean[key]
  return clean as unknown as SavedAlbum
}

const getRatings = async (db: Firestore, id: string) => (await getDocs(collection(db, 'albums', id, 'ratings'))).docs

// Each of these saves the album, my note, and the combined copy together, or none of them.

export async function addAlbum(db: Firestore, { isPrivate, ownNote, doesNotPlay, ...input }: AlbumInput) {
  const ref = doc(collection(db, home(isPrivate)))
  const album = withoutEmpty({ ...input, addedAt: Timestamp.now() })
  await runTransaction(db, async (transaction) => {
    const changeCopy = await openCopy(db, transaction)
    transaction.set(ref, album)
    if (!isPrivate) changeCopy(ref.id, album)
    saveOwnInfo(transaction, db, ref.id, { ownNote, doesNotPlay })
  })
  kept.delete(db)
  return ref.id
}

// input.isPrivate says where the album should be, and before.isPrivate where it is now.
export async function updateAlbum(db: Firestore, id: string, { isPrivate, ownNote, doesNotPlay, ...input }: AlbumInput, before: Before = {}) {
  const from = doc(db, home(before.isPrivate), id)
  const isMoving = Boolean(isPrivate) !== Boolean(before.isPrivate)
  // So people can still delete their rating of a hidden CD along with their account.
  const hidesRatings = isMoving && isPrivate && (await getRatings(db, id)).length > 0
  await runTransaction(db, async (transaction) => {
    const saved = await transaction.get(from)
    if (!saved.exists()) throw new Error('This album is gone')
    const changeCopy = await openCopy(db, transaction)
    // Keeps its ID, for links, and the date I added it.
    const album = withoutEmpty({ ...(saved.data() as SavedAlbum), ...input })
    transaction.set(doc(db, home(isPrivate), id), album)
    if (isMoving) transaction.delete(from)
    changeCopy(id, isPrivate ? null : album)
    if (hidesRatings) transaction.set(doc(db, 'settings', 'hiddenAlbums'), { ids: arrayUnion(id) }, { merge: true })
    saveOwnInfo(transaction, db, id, { ownNote, doesNotPlay }, before)
  })
  kept.delete(db)
}

// Its ratings go too. Firestore would leave them behind.
export async function deleteAlbum(db: Firestore, id: string, before: Before = {}) {
  const ratings = await getRatings(db, id)
  await runTransaction(db, async (transaction) => {
    const changeCopy = await openCopy(db, transaction)
    transaction.delete(doc(db, home(before.isPrivate), id))
    ratings.forEach(({ ref }) => transaction.delete(ref))
    transaction.delete(doc(db, 'pickCounts', id))
    changeCopy(id, null)
    saveOwnInfo(transaction, db, id, {}, before)
  })
  kept.delete(db)
}
