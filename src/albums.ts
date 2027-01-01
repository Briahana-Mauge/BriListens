import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getCountFromServer, getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
  type Firestore,
  type Timestamp,
} from 'firebase/firestore'
import { compareArtists } from './artists.ts'

export type Explicitness = 'explicit' | 'clean' | 'na'

export interface AlbumInput {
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
  isCompilation?: boolean
  // From a movie or show. A CD can be this and a compilation, or have an album number too.
  isSoundtrack?: boolean
  // A Christmas or other holiday CD. Works alongside the other types, like isSoundtrack.
  isHoliday?: boolean
  // Recorded at a concert.
  isLive?: boolean
}

export interface Album extends AlbumInput {
  id: string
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
  'discCount',
  'hasDvd',
  'hasComputerExtras',
  'albumNumber',
  'isOnlyAlbum',
  'isCompilation',
  'isSoundtrack',
  'isHoliday',
  'isLive',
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

export type EditionKind = 'deluxe' | 'limited' | 'special'
export type IconKind = EditionKind | 'dvd' | 'cdRom'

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
  if (album.isSoundtrack) names.push('Soundtrack')
  return names
}

async function loadAlbums(db: Firestore): Promise<Album[]> {
  const snapshot = await getDocs(collection(db, 'albums'))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as AlbumInput), id: item.id }))
    .sort((a, b) => compareArtists(a, b) || a.year - b.year)
}

// Every album counts toward Firebase's free daily limit each time it loads, and most pages need
// them all. So they are kept for a while, and shared as people move around the site.
const keepFor = 10 * 60 * 1000
const kept = new WeakMap<Firestore, { albums: Promise<Album[]>; until: number }>()

// Fresh skips the kept ones, for Admin.
export async function listAlbums(db: Firestore, { fresh = false } = {}): Promise<Album[]> {
  let current = kept.get(db)
  if (fresh || !current || current.until < Date.now()) {
    current = { albums: loadAlbums(db), until: Date.now() + keepFor }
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

export async function countAlbums(db: Firestore): Promise<number> {
  return (await getCountFromServer(collection(db, 'albums'))).data().count
}

export async function getAlbum(db: Firestore, id: string): Promise<Album | null> {
  const current = kept.get(db)
  if (current && current.until > Date.now()) {
    // Not there could mean it is brand new, so that still asks Firebase.
    const found = (await current.albums.catch(() => [])).find((album) => album.id === id)
    if (found) return found
  }
  const docSnap = await getDoc(doc(db, 'albums', id))
  if (!docSnap.exists()) {
    return null
  }
  return { ...(docSnap.data() as AlbumInput), id }
}

// Firestore rejects undefined, so empty optional fields are left out or removed.
export async function addAlbum(db: Firestore, input: AlbumInput) {
  const data: Record<string, unknown> = { ...input, addedAt: serverTimestamp() }
  for (const key of optional) if (!data[key]) delete data[key]
  const created = await addDoc(collection(db, 'albums'), data)
  kept.delete(db)
  return created.id
}

export async function updateAlbum(db: Firestore, id: string, input: AlbumInput) {
  const data: Record<string, unknown> = { ...input }
  for (const key of optional) if (!data[key]) data[key] = deleteField()
  await updateDoc(doc(db, 'albums', id), data)
  kept.delete(db)
}

export async function deleteAlbum(db: Firestore, id: string) {
  await deleteDoc(doc(db, 'albums', id))
  kept.delete(db)
}
