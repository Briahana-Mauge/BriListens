import type { AppleTrack } from './apple.ts'

export interface CdSong {
  key: string
  title: string
  // Which of my discs it is on, and where: 1, 2, 3, with no gaps.
  disc: number
  number: number
  // Left out for a song I typed in myself.
  track?: AppleTrack
}

// How a song is saved in an album's secretSongs.
export function secretName({ title, track }: Pick<CdSong, 'title' | 'track'>) {
  return track ? String(track.trackId) : title
}

type Waiting = Omit<CdSong, 'number' | 'disc'> & { wanted?: number }

// "16. Rock With You" becomes number 16, and "2-3. Rock With You" is disc 2, number 3.
// "99 Problems" has no dot after the number, so it is just a title.
export function readExtraSong(line: string): { title: string; wanted?: number; disc?: number } {
  const match = line.match(/^\s*(?:(\d)-)?(\d{1,3})[.)]\s+(.+)$/)
  if (!match) return { title: line.trim() }
  return { title: match[3].trim(), wanted: Number(match[2]), disc: Number(match[1] ?? 1) }
}

// Puts songs with a wanted number in that spot, and fills the other spots in Apple's order.
function placeOnDisc(disc: number, songs: Waiting[]): CdSong[] {
  const wanted = songs.filter((song) => song.wanted).sort((a, b) => a.wanted! - b.wanted!)
  const others = songs.filter((song) => !song.wanted)
  return songs.map((_, index) => {
    const number = index + 1
    const next = wanted.length && (wanted[0].wanted! <= number || !others.length) ? wanted.shift()! : others.shift()!
    return { key: next.key, title: next.title, track: next.track, disc, number }
  })
}

interface Corrections {
  trackNumbers?: Record<string, number>
  extraTracks?: string[]
  // How many music CDs my copy has. With one, all the songs are numbered together,
  // even when Apple splits them into several discs.
  discCount?: number
  // The first song of disc 2, disc 3, and so on, when Apple lists them all as one disc.
  discStarts?: number[]
}

// The songs in the order of my CD. `tracks` should already leave out hidden songs.
export function orderSongs(
  tracks: AppleTrack[],
  { trackNumbers = {}, extraTracks = [], discCount = 1, discStarts = [] }: Corrections,
) {
  const starts = discStarts
    .slice(0, discCount - 1)
    .map((id) => tracks.findIndex((track) => track.trackId === id))
    .filter((position) => position > 0)
  function discOf(track: AppleTrack) {
    if (discCount <= 1) return 1
    if (!starts.length) return track.discNumber
    return 1 + starts.filter((position) => position <= tracks.indexOf(track)).length
  }
  const extras = extraTracks.map((line, index) => ({ key: `extra-${index}`, ...readExtraSong(line) }))
  const discs = [...new Set(tracks.map(discOf))].sort((a, b) => a - b)
  if (!discs.length) discs.push(1)
  const lastDisc = discs[discs.length - 1]
  // Songs without a number go at the very end.
  const extraDisc = (disc?: number) => (disc && discs.includes(disc) ? disc : lastDisc)

  return discs.flatMap((disc) =>
    placeOnDisc(disc, [
      ...tracks
        .filter((track) => discOf(track) === disc)
        .map((track) => ({
          key: String(track.trackId),
          title: track.trackName,
          track,
          wanted: trackNumbers[track.trackId],
        })),
      ...extras
        .filter((extra) => extraDisc(extra.disc) === disc)
        .map(({ key, title, wanted }) => ({ key, title, wanted })),
    ]),
  )
}
