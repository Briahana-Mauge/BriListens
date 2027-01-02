import type { Album } from './albums.ts'
import { artistNames } from './artists.ts'
import { albumKey, type PickedAlbum } from './suggestions.ts'

// Finds an album in my collection by its Apple ID, or by its title and any of its artist names.
export function findOwned(collection: Album[]) {
  const ids = new Map<string | number, string>()
  for (const album of collection) {
    if (album.itunesCollectionId) ids.set(album.itunesCollectionId, album.id)
    for (const artist of [album.artist, ...artistNames(album)]) ids.set(albumKey({ title: album.title, artist }), album.id)
  }
  return (album: PickedAlbum) => ids.get(album.itunesCollectionId ?? '') ?? ids.get(albumKey(album))
}
