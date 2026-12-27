import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  serverTimestamp,
  updateDoc,
  type Firestore,
} from 'firebase/firestore'

export type Explicitness = 'explicit' | 'clean' | 'na'

export interface AlbumInput {
  title: string
  artist: string
  edition: string
  // Commas separate several labels: "LaFace, Arista".
  label: string
  explicitness: Explicitness
  year: number
  genre: string
  artworkUrl: string
  myNotes: string
  favorite: boolean
  // Separate names for a CD by more than one artist. Left out when `artist` is enough.
  filterArtists?: string[]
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
  // Left out for an ordinary single CD.
  discCount?: number
  hasDvd?: boolean
  hasComputerExtras?: boolean
  // Which of the artist's albums this is: 1 is the debut. Compilations have no number.
  albumNumber?: number
  isCompilation?: boolean
  // From a movie or show. A CD can be this and a compilation, or have an album number too.
  isSoundtrack?: boolean
  // A Christmas or other holiday CD. Works alongside the other types, like isSoundtrack.
  isHoliday?: boolean
}

export interface Album extends AlbumInput {
  id: string
}

const optional = [
  'filterArtists',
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
  'discCount',
  'hasDvd',
  'hasComputerExtras',
  'albumNumber',
  'isCompilation',
  'isSoundtrack',
  'isHoliday',
] as const

// Each of a CD's labels on its own. Empty if I have not filled any in.
export function labelNames(album: Album) {
  return [...new Set(album.label.split(',').map((name) => name.trim()).filter(Boolean))]
}

// 1 is "Debut", 2 is "Sophomore", 3 is "3rd", and so on.
export function albumNumberName(number: number) {
  if (number === 1) return 'Debut'
  if (number === 2) return 'Sophomore'
  const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
  return number + endings[new Intl.PluralRules('en', { type: 'ordinal' }).select(number)]
}

// What the album type filter calls this CD. Soundtracks and holiday CDs can have
// other types too, and the list is empty if I have not said.
export function albumTypes(album: Album) {
  const types: string[] = []
  if (album.isCompilation) types.push('Compilation')
  else if (album.albumNumber) types.push(albumNumberName(album.albumNumber))
  else if (album.filterArtists && album.filterArtists.length > 1) types.push('Joint album')
  if (album.isSoundtrack) types.push('Soundtrack')
  if (album.isHoliday) types.push('Holiday')
  return types
}

export async function listAlbums(db: Firestore): Promise<Album[]> {
  const snapshot = await getDocs(collection(db, 'albums'))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as AlbumInput), id: item.id }))
    .sort((a, b) => a.artist.localeCompare(b.artist, undefined, { numeric: true }) || a.year - b.year)
}

export async function getAlbum(db: Firestore, id: string): Promise<Album | null> {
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
  return created.id
}

export async function updateAlbum(db: Firestore, id: string, input: AlbumInput) {
  const data: Record<string, unknown> = { ...input }
  for (const key of optional) if (!data[key]) data[key] = deleteField()
  await updateDoc(doc(db, 'albums', id), data)
}

export async function deleteAlbum(db: Firestore, id: string) {
  await deleteDoc(doc(db, 'albums', id))
}
