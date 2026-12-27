export interface AppleAlbum {
  collectionId: number
  collectionName: string
  artistName: string
  releaseDate?: string
  primaryGenreName?: string
  artworkUrl100?: string
}

// Reads the album ID from a link such as https://music.apple.com/us/album/album-name/964294743
function albumIdFromLink(text: string) {
  return text.match(/(?:music|itunes)\.apple\.com\/\S*?album\/(?:[^/\s?]+\/)?(?:id)?(\d+)/)?.[1]
}

// Apple's album search leaves out explicit albums, so an Apple Music link works here too.
export async function searchAlbums(term: string): Promise<AppleAlbum[]> {
  const id = albumIdFromLink(term)
  const url = id
    ? `https://itunes.apple.com/lookup?id=${id}`
    : `https://itunes.apple.com/search?${new URLSearchParams({ term, entity: 'album', limit: '5' })}`
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Apple answered with HTTP ${response.status}`)
  const results: (AppleAlbum & { wrapperType?: string })[] = (await response.json()).results
  return results.filter((result) => result.wrapperType === 'collection')
}
export interface AppleTrack {
  trackId: number
  trackName: string
  trackNumber: number
  discNumber: number
  // explicit, cleaned, or notExplicit
  trackExplicitness: string
  previewUrl?: string
  // The album's page on Apple Music.
  collectionViewUrl?: string
}

export async function getTracks(albumId: number): Promise<AppleTrack[]>{
  const response = await fetch(`https://itunes.apple.com/lookup?id=${albumId}&entity=song`)
  if(!response.ok) throw new Error(`Apple answered with HTTP ${response.status}`)
  const results:(AppleTrack & { wrapperType?: string })[] = (await response.json()).results
  return results.filter((result) => result.wrapperType === 'track')
}