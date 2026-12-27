export interface AppleAlbum {
  collectionId: number
  collectionName: string
  artistName: string
  releaseDate?: string
  primaryGenreName?: string
  artworkUrl100?: string
}

export async function searchAlbums(term: string): Promise<AppleAlbum[]> {
  const params = new URLSearchParams({ term, entity: 'album', limit: '5' })
  const response = await fetch(`https://itunes.apple.com/search?${params}`)
  if (!response.ok) throw new Error(`Apple answered with HTTP ${response.status}`)
  return (await response.json()).results
}
