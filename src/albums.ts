import {
  addDoc,
  collection,
  deleteDoc,
  deleteField,
  doc,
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
  myRating?: number
  // Full date as YYYY-MM-DD, so sorting it as text puts it in date order.
  releaseDate?: string
  itunesCollectionId?: number
  spotifyAlbumId?: string
  // Left out for an ordinary single CD.
  discCount?: number
  hasDvd?: boolean
  hasComputerExtras?: boolean
}

export interface Album extends AlbumInput {
  id: string
}

const optional = [
  'myRating',
  'releaseDate',
  'itunesCollectionId',
  'spotifyAlbumId',
  'discCount',
  'hasDvd',
  'hasComputerExtras',
] as const

export async function listAlbums(db: Firestore): Promise<Album[]> {
  const snapshot = await getDocs(collection(db, 'albums'))
  return snapshot.docs
    .map((item) => ({ ...(item.data() as AlbumInput), id: item.id }))
    .sort((a, b) => a.artist.localeCompare(b.artist) || a.year - b.year)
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
