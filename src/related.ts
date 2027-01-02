import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'
import type { Album } from './albums.ts'
import { artistNames, plainText } from './artists.ts'

// Two artists with something in common, and why. The order does not matter.
export interface ArtistPair {
  one: string
  two: string
  why: string
}

// Used until I save my own list in Admin, which starts out as a copy of this one.
const firstPairs: ArtistPair[] = [
  { one: 'Beyoncé', two: "Destiny's Child", why: 'Beyoncé was a member' },
  { one: 'Kelly Rowland', two: "Destiny's Child", why: 'Kelly was a member' },
  { one: 'Beyoncé', two: 'Kelly Rowland', why: "Both in Destiny's Child" },
  { one: 'Beyoncé', two: 'Jay-Z', why: 'Married, and often on songs together' },
  { one: 'Omarion', two: 'B2K', why: 'Omarion was a member' },
  { one: 'Justin Timberlake', two: '*NSYNC', why: 'Justin was a member' },
  { one: 'Will Smith', two: 'DJ Jazzy Jeff & The Fresh Prince', why: 'Will is the Fresh Prince' },
  { one: 'Raven-Symoné', two: 'The Cheetah Girls', why: 'Raven was in the movies' },
  { one: '3LW', two: 'The Cheetah Girls', why: 'Adrienne and Kiely were in both' },
  { one: 'Brandy', two: 'Monica', why: 'They sang The Boy Is Mine together' },
]

const saved = (db: Firestore) => doc(db, 'settings', 'related')

export async function getArtistPairs(db: Firestore): Promise<ArtistPair[]> {
  return ((await getDoc(saved(db))).data()?.pairs as ArtistPair[] | undefined) ?? firstPairs
}

export async function saveArtistPairs(db: Firestore, pairs: ArtistPair[]) {
  await setDoc(saved(db), { pairs })
}

// True when both are about the same two artists, whichever comes first.
export function isSamePair(a: ArtistPair, b: ArtistPair) {
  const names = (pair: ArtistPair) => [pair.one, pair.two].map(plainText).sort().join('|')
  return names(a) === names(b)
}

export interface RelatedArtist {
  name: string
  why: string
  // One of their CDs, for a cover.
  album: Album
}

// Artists in my collection who go with the ones on this CD. A pair only shows when I own CDs by both.
export function relatedArtists(album: Album, albums: Album[], pairs: ArtistPair[]): RelatedArtist[] {
  return relatedTo(artistNames(album), albums, pairs, album.id)
}

// The same, for artists by name. Covers never come from the album left out.
export function relatedTo(mine: string[], albums: Album[], pairs: ArtistPair[], leftOut?: string): RelatedArtist[] {
  const isMine = (name: string) => mine.some((own) => plainText(own) === plainText(name))
  const found = new Map<string, RelatedArtist>()
  const add = (name: string, why: string) => {
    if (isMine(name) || found.has(plainText(name))) return
    const theirs = albums.filter((other) => other.id !== leftOut && artistNames(other).some((own) => plainText(own) === plainText(name)))
    // One of their own before a joint album.
    const best = theirs.find((other) => artistNames(other).length === 1) ?? theirs[0]
    if (best) found.set(plainText(name), { name: artistNames(best).find((own) => plainText(own) === plainText(name)) ?? name, why, album: best })
  }
  for (const { one, two, why } of pairs) {
    if (isMine(one)) add(two, why)
    else if (isMine(two)) add(one, why)
  }
  // People who made a CD together, which the site already knows.
  for (const other of albums) {
    const names = artistNames(other)
    if (names.length > 1 && !other.isCompilation && names.some(isMine)) names.forEach((name) => add(name, `Made ${other.title} together`))
  }
  return [...found.values()]
}

// The CDs before and after this one, in the order of the collection page. The ends meet.
export function neighbors(albumId: string, albums: Album[]): [Album, Album] | null {
  const at = albums.findIndex(({ id }) => id === albumId)
  if (at < 0 || albums.length < 3) return null
  return [albums.at(at - 1)!, albums[(at + 1) % albums.length]]
}
