import { genreNames, labelNames, type Album } from './albums.ts'
import { artistNames, compareArtists, compareNames } from './artists.ts'

export interface Count {
  name: string
  count: number
}

export const decadeOf = (year: number) => `${Math.floor(year / 10) * 10}s`

// How many times each name comes up, most first. Ties go A to Z.
function tally(names: string[]): Count[] {
  const counts = new Map<string, number>()
  for (const name of names) counts.set(name, (counts.get(name) ?? 0) + 1)
  return [...counts].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || compareNames(a.name, b.name))
}

// The first few, plus anyone tied with the last of them, so nobody is cut off unfairly.
// A very long tie is left out instead.
export function topWithTies(counts: Count[], wanted: number, most = wanted + 4): Count[] {
  const last = counts[wanted - 1]?.count ?? 0
  const tied = counts.filter(({ count }) => count >= last)
  return tied.length > most ? counts.filter(({ count }) => count > last) : tied
}

const released = (album: Album) => album.releaseDate ?? String(album.year)

export function collectionStats(albums: Album[]) {
  const years = albums.map(({ year }) => year)
  const decades = tally(years.map(decadeOf))
  return {
    firstYear: Math.min(...years),
    lastYear: Math.max(...years),
    debuts: albums.filter(({ albumNumber }) => albumNumber === 1).length,
    crownedSongs: albums.reduce((sum, { favoriteSongs }) => sum + (favoriteSongs?.length ?? 0), 0),
    topDecade: decades[0],
    decades: [...decades].sort((a, b) => a.name.localeCompare(b.name)),
    // Various Artists is many people, so it is not anyone's most collected.
    artists: topWithTies(tally(albums.flatMap(artistNames).filter((name) => name !== 'Various Artists')), 8),
    labels: topWithTies(tally(albums.flatMap(labelNames)), 7),
    genres: topWithTies(tally(albums.flatMap(genreNames)), 5),
    // The CD that came latest in an artist's career, such as their 8th album. The first one added wins a tie.
    furthest: albums.reduce<Album | null>((a, b) => ((b.albumNumber ?? 0) > (a?.albumNumber ?? 0) ? b : a), null),
    // Artists with one studio album ever, by artist.
    oneAndDone: albums.filter(({ isOnlyAlbum }) => isOnlyAlbum).sort(compareArtists),
    // Albums marked "not applicable" never had curse words, so they are clean too.
    clean: albums.filter(({ explicitness }) => explicitness !== 'explicit').length,
    explicit: albums.filter(({ explicitness }) => explicitness === 'explicit').length,
    oldest: albums.reduce((a, b) => (released(b) < released(a) ? b : a)),
    latest: albums.reduce((a, b) => (released(b) > released(a) ? b : a)),
    // By when I added it, not when it came out.
    newest: albums.reduce((a, b) => ((b.addedAt?.toMillis() ?? 0) > (a.addedAt?.toMillis() ?? 0) ? b : a)),
  }
}

// My rating beside someone else's: the visitor average, or one person's own.
export interface Gap {
  album: Album
  bri: number
  theirs: number
}

// The albums we rate most differently, biggest difference first.
export function biggestGaps(rated: Gap[], most = 5): Gap[] {
  const size = ({ bri, theirs }: Gap) => Math.abs(bri - theirs)
  return rated.filter((gap) => size(gap) > 0).sort((a, b) => size(b) - size(a)).slice(0, most)
}
