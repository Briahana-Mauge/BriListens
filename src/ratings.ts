import {
  average,
  collection,
  count,
  deleteDoc,
  doc,
  getAggregateFromServer,
  getDoc,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore'

// The document ID is the visitor's own ID, so everyone gets one rating per album.
const ratingRef = (db: Firestore, albumId: string, uid: string) => doc(db, 'albums', albumId, 'ratings', uid)

// Kept until the page is reloaded, so flipping through CDs and opening Stats does not ask for the
// same ones again.
const kept = new WeakMap<Firestore, Map<string, number | null>>()
function keep(db: Firestore, albumId: string, uid: string, stars: number | null) {
  const mine = kept.get(db) ?? new Map<string, number | null>()
  kept.set(db, mine.set(`${uid}/${albumId}`, stars))
}

export async function getMyRating(db: Firestore, albumId: string, uid: string): Promise<number | null> {
  const known = kept.get(db)?.get(`${uid}/${albumId}`)
  if (known !== undefined) return known
  const saved = await getDoc(ratingRef(db, albumId, uid))
  const stars = saved.exists() ? (saved.data().stars as number) : null
  keep(db, albumId, uid, stars)
  return stars
}

export async function saveRating(db: Firestore, albumId: string, uid: string, stars: number) {
  await setDoc(ratingRef(db, albumId, uid), { stars, updatedAt: serverTimestamp() })
  keep(db, albumId, uid, stars)
}

export async function removeRating(db: Firestore, albumId: string, uid: string) {
  await deleteDoc(ratingRef(db, albumId, uid))
  keep(db, albumId, uid, null)
}

export interface VisitorRatings {
  count: number
  // Null when nobody has rated it yet.
  average: number | null
}

// Firestore adds these up itself, which costs far less than loading every rating.
export async function getVisitorRatings(db: Firestore, albumId: string): Promise<VisitorRatings> {
  const result = await getAggregateFromServer(collection(db, 'albums', albumId, 'ratings'), {
    count: count(),
    average: average('stars'),
  })
  return result.data()
}
