import { songIdFromLink, type AppleTrack } from './apple.ts'

export interface CdSong {
  key: string
  title: string
  // Which of my discs it is on, and where: 1, 2, 3, with no gaps.
  disc: number
  number: number
  // Left out for a song I typed in myself.
  track?: AppleTrack
  // For a song I typed in: where Apple has it on another album.
  previewId?: number
  // Hidden songs that play at the end of this same track.
  hiddenInside: HiddenSong[]
}

export interface HiddenSong {
  key: string
  title: string
  previewId?: number
}

// How a song is saved in an album's secretSongs and bonusSongs.
export function songName({ title, track }: Pick<CdSong, 'title' | 'track'>) {
  return track ? String(track.trackId) : title
}

type Waiting = Omit<CdSong, 'number' | 'disc' | 'hiddenInside'> & { wanted?: number }

// "16. Rock With You" becomes number 16, and "2-3. Rock With You" is disc 2, number 3.
// "99 Problems" has no dot after the number, so it is just a title.
// "* Girlfriend (Remix)" is a special mention: a song I like that is not on the CD.
// "12+. Be Like That" is hidden inside track 12, so it gets no number of its own.
// A link to the song on Apple Music can go at the end.
interface ExtraSong {
  title: string
  wanted?: number
  disc?: number
  isInside: boolean
  isMention: boolean
  previewId?: number
}

export function readExtraSong(line: string): ExtraSong {
  const link = line.match(/\s(https?:\/\/\S+)\s*$/)
  const text = link ? line.slice(0, link.index) : line
  const previewId = link ? songIdFromLink(link[1]) : undefined
  const mention = text.match(/^\s*\*\s+(.+)$/)
  if (mention) return { title: mention[1].trim(), isInside: false, isMention: true, previewId }
  const match = text.match(/^\s*(?:(\d)-)?(\d{1,3})(\+?)[.)]\s+(.+)$/)
  if (!match) return { title: text.trim(), isInside: false, isMention: false, previewId }
  return {
    title: match[4].trim(),
    wanted: Number(match[2]),
    disc: Number(match[1] ?? 1),
    isInside: match[3] === '+',
    isMention: false,
    previewId,
  }
}

// Keys match the ones orderSongs gives, so every typed song has its own.
export function specialMentions(extraTracks: string[] = []) {
  return extraTracks.map((line, index) => ({ key: `extra-${index}`, ...readExtraSong(line) })).filter((song) => song.isMention)
}

// Every hidden track on a CD: the songs I ticked, and the ones inside another track.
export function countHiddenTracks({ secretSongs = [], extraTracks = [] }: { secretSongs?: string[]; extraTracks?: string[] }) {
  return secretSongs.length + extraTracks.filter((line) => readExtraSong(line).isInside).length
}

// Puts songs with a wanted number in that spot, and fills the other spots in Apple's order.
function placeOnDisc(disc: number, songs: Waiting[]): CdSong[] {
  const wanted = songs.filter((song) => song.wanted).sort((a, b) => a.wanted! - b.wanted!)
  const others = songs.filter((song) => !song.wanted)
  return songs.map((_, index) => {
    const number = index + 1
    const next = wanted.length && (wanted[0].wanted! <= number || !others.length) ? wanted.shift()! : others.shift()!
    return { key: next.key, title: next.title, track: next.track, previewId: next.previewId, disc, number, hiddenInside: [] }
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
  const typed = extraTracks.map((line, index) => ({ key: `extra-${index}`, ...readExtraSong(line) }))
  const extras = typed.filter((song) => !song.isInside && !song.isMention)
  // A bonus disc that Apple does not have still counts, when I typed in its songs.
  const typedDiscs = extras.flatMap(({ disc }) => (disc && disc <= discCount ? disc : []))
  const discs = [...new Set([...tracks.map(discOf), ...typedDiscs])].sort((a, b) => a - b)
  if (!discs.length) discs.push(1)
  const lastDisc = discs[discs.length - 1]
  // Songs without a number go at the very end.
  const extraDisc = (disc?: number) => (disc && discs.includes(disc) ? disc : lastDisc)

  const songs = discs.flatMap((disc) =>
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
        .map(({ key, title, wanted, previewId }) => ({ key, title, wanted, previewId })),
    ]),
  )
  for (const { key, title, wanted, disc, previewId } of typed.filter((song) => song.isInside)) {
    // If there is no such track, the end of the disc is the likeliest place.
    const onDisc = songs.filter((song) => song.disc === extraDisc(disc))
    const host = onDisc.find((song) => song.number === wanted) ?? onDisc[onDisc.length - 1]
    host?.hiddenInside.push({ key, title, previewId })
  }
  return songs
}

// Apple's IDs for the songs I typed in with a link.
export function linkedSongIds(extraTracks: string[] = []) {
  return extraTracks.flatMap((line) => readExtraSong(line).previewId ?? [])
}
