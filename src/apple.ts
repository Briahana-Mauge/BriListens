export interface AppleAlbum {
  collectionId: number
  collectionName: string
  artistName: string
  releaseDate?: string
  primaryGenreName?: string
  artworkUrl100?: string
  // explicit, cleaned, or notExplicit
  collectionExplicitness?: string
  trackCount?: number
  // Filled in only when the album was found by its UPC.
  upc?: string
}

// Reads the album ID from a link such as https://music.apple.com/us/album/album-name/964294743
function albumIdFromLink(text: string) {
  return text.match(/(?:music|itunes)\.apple\.com\/\S*?album\/(?:[^/\s?]+\/)?(?:id)?(\d+)/)?.[1]
}

type AppleResult = AppleAlbum & { wrapperType?: string; artistId?: number }

async function ask(path: string): Promise<AppleResult[]> {
  const response = await fetch(`https://itunes.apple.com/${path}`)
  if (!response.ok) throw new Error(`Apple answered with HTTP ${response.status}`)
  return (await response.json()).results
}

const onlyAlbums = (results: AppleResult[]) => results.filter((result) => result.wrapperType === 'collection')

const wordsIn = (text: string) =>
  text
    .toLowerCase()
    .replace(/['’.]/g, '')
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)

// Finds albums by artist and title, by UPC, or by an Apple Music link.
export async function searchAlbums(term: string): Promise<AppleAlbum[]> {
  const id = albumIdFromLink(term)
  if (id) return onlyAlbums(await ask(`lookup?id=${id}`))

  const upc = term.replace(/[\s-]/g, '')
  if (/^\d{11,14}$/.test(upc)) {
    return onlyAlbums(await ask(`lookup?upc=${upc}`)).map((album) => ({ ...album, upc }))
  }

  // Apple's album search leaves out explicit albums. Its song search and each artist's
  // own album list include them, so all three are combined. The extras may fail quietly.
  const search = (entity: string, limit: number) =>
    ask(`search?${new URLSearchParams({ term, entity, limit: String(limit) })}`)
  const [albums, songs] = await Promise.all([search('album', 25), search('song', 50).catch(() => [])])

  const wanted = wordsIn(term)
  const artistIds = new Set<number>()
  for (const { artistId, artistName } of [...songs, ...albums]) {
    if (artistId && wordsIn(artistName).some((word) => word.length > 2 && wanted.includes(word))) artistIds.add(artistId)
  }
  const explicitIds = songs
    .filter((song) => song.collectionExplicitness === 'explicit')
    .map((song) => song.collectionId)
  const extras = await Promise.all([
    explicitIds.length ? ask(`lookup?id=${[...new Set(explicitIds)].slice(0, 20).join(',')}`).catch(() => []) : [],
    ...[...artistIds].slice(0, 3).map((artistId) => ask(`lookup?id=${artistId}&entity=album&limit=200`).catch(() => [])),
  ])

  // Best matches first: albums whose title and artist contain the most of the typed words.
  const found = new Map(onlyAlbums([...albums, ...extras.flat()]).map((album) => [album.collectionId, album]))
  const score = (album: AppleAlbum) => {
    const words = wordsIn(`${album.collectionName} ${album.artistName}`)
    const matched = wanted.filter((word) => words.includes(word)).length
    const isShort = / - (Single|EP)$/.test(album.collectionName)
    return matched - (isShort ? 0.5 : 0) - words.length / 100
  }
  return [...found.values()].sort((a, b) => score(b) - score(a)).slice(0, 10)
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
  // The song's own page there.
  trackViewUrl?: string
}

// Answers are kept until the page is reloaded, so the album page can ask early for the CDs on either side.
const answers = new Map<string, { songs?: AppleTrack[]; promise: Promise<AppleTrack[]> }>()

async function askForSongs(query: string): Promise<AppleTrack[]> {
  const response = await fetch(`https://itunes.apple.com/lookup?${query}`)
  if (!response.ok) throw new Error(`Apple answered with HTTP ${response.status}`)
  const results: (AppleTrack & { wrapperType?: string })[] = (await response.json()).results
  return results.filter((result) => result.wrapperType === 'track')
}

function lookUpSongs(query: string): Promise<AppleTrack[]> {
  const saved = answers.get(query)
  if (saved) return saved.promise
  const answer: { songs?: AppleTrack[]; promise: Promise<AppleTrack[]> } = {
    promise: askForSongs(query).then(
      (songs) => (answer.songs = songs),
      (error) => {
        // Forgotten, so the next try asks Apple again.
        answers.delete(query)
        throw error
      },
    ),
  }
  answers.set(query, answer)
  return answer.promise
}

const albumQuery = (albumId: number) => `id=${albumId}&entity=song&limit=200`
const songsQuery = (ids: number[]) => `id=${ids.join(',')}`

export const getTracks = (albumId: number) => lookUpSongs(albumQuery(albumId))

// Songs from any album, by their own IDs.
export const getSongs = (ids: number[]) => lookUpSongs(songsQuery(ids))

// The same songs with no waiting, when Apple has already answered.
export const savedTracks = (albumId: number) => answers.get(albumQuery(albumId))?.songs
export const savedSongs = (ids: number[]) => answers.get(songsQuery(ids))?.songs

// Reads the song ID from a song's Apple Music link, which ends in ?i=303095580 or /song/name/303095580
export function songIdFromLink(link: string) {
  if (!/^https?:\/\/(?:music|itunes)\.apple\.com\//.test(link)) return undefined
  const id = link.match(/[?&]i=(\d+)/)?.[1] ?? link.match(/\/song\/(?:[^/?]+\/)?(\d+)/)?.[1]
  return id ? Number(id) : undefined
}
