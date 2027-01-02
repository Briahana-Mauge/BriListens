import type { Firestore } from 'firebase/firestore'
import type { Album } from './albums.ts'
import { getMyRating } from './ratings.ts'
import type { Gap } from './stats.ts'

// How many albums need both ratings before comparing says anything.
export const enoughRatings = 5

export interface Comparison {
  // True when `rated` has the visitor's own ratings, and not everyone's average.
  isPersonal: boolean
  rated: Gap[]
  // How many of the albums I rated they have rated too. Undefined when signed out.
  own?: number
  // One I rated that they haven't, so they know where to go next.
  next?: Album
}

// Compares my ratings with the visitor's own when they have rated enough of the same albums, or
// with the visitor average. `uid` is left out when signed out, and for me.
export async function compareRatings(db: Firestore, albums: Album[], uid?: string): Promise<Comparison> {
  // Only the ones I rated, because there is nothing to compare the rest to.
  const mine = albums.filter(({ myRating }) => myRating)
  const beside = (theirs: (number | null)[]): Gap[] =>
    mine.flatMap((album, index) => {
      const rating = theirs[index]
      return rating === null ? [] : { album, bri: album.myRating!, theirs: rating }
    })
  const own = uid ? beside(await Promise.all(mine.map(({ id }) => getMyRating(db, id, uid)))) : undefined
  if (own && own.length >= enoughRatings) return { isPersonal: true, rated: own, own: own.length }
  // These came with the albums, so they cost nothing.
  const averages = mine.map(({ visitorAverage }) => (visitorAverage ? Math.round(visitorAverage * 10) / 10 : null))
  const left = own && mine.filter((album) => !own.some((gap) => gap.album.id === album.id))
  const next = left?.[Math.floor(Math.random() * left.length)]
  return { isPersonal: false, rated: beside(averages), own: own?.length, next }
}
