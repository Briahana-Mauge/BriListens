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

export async function getMyRating(db: Firestore, albumId: string, uid: string): Promise<number | null> {
  const saved = await getDoc(ratingRef(db, albumId, uid))
  return saved.exists() ? (saved.data().stars as number) : null
}

export async function saveRating(db: Firestore, albumId: string, uid: string, stars: number) {
  await setDoc(ratingRef(db, albumId, uid), { stars, updatedAt: serverTimestamp() })
}

export async function removeRating(db: Firestore, albumId: string, uid: string) {
  await deleteDoc(ratingRef(db, albumId, uid))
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
