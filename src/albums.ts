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
  // Left out for an ordinary single CD.
  discCount?: number
  hasDvd?: boolean
  hasComputerExtras?: boolean
  // Which of the artist's albums this is: 1 is the debut. Compilations have no number.
  albumNumber?: number
  isCompilation?: boolean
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
  'discCount',
  'hasDvd',
  'hasComputerExtras',
  'albumNumber',
  'isCompilation',
] as const

// 1 is "Debut", 2 is "Sophomore", 3 is "3rd", and so on.
export function albumNumberName(number: number) {
  if (number === 1) return 'Debut'
  if (number === 2) return 'Sophomore'
  const endings: Record<string, string> = { one: 'st', two: 'nd', few: 'rd', other: 'th' }
  return number + endings[new Intl.PluralRules('en', { type: 'ordinal' }).select(number)]
}

// What the album type filter calls this CD, or undefined if I have not said.
export function albumType(album: Album) {
  if (album.isCompilation) return 'Compilation'
  if (album.albumNumber) return albumNumberName(album.albumNumber)
  if (album.filterArtists && album.filterArtists.length > 1) return 'Joint album'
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
