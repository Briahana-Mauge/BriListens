import { doc, getDoc, setDoc, type Firestore } from 'firebase/firestore'

export type FavoritesView = 'albums' | 'songs' | 'covers'

// In the usual order. The one I pick in Admin moves to the front.
export const favoritesViews: { id: FavoritesView; label: string }[] = [
  { id: 'albums', label: 'Albums' },
  { id: 'songs', label: 'Songs' },
  { id: 'covers', label: 'Cover Art' },
]

const site = (db: Firestore) => doc(db, 'settings', 'site')

// What the Favorites page opens on. Albums, until I pick something else.
export async function getFavoritesFirst(db: Firestore): Promise<FavoritesView> {
  const saved = (await getDoc(site(db))).data()?.favoritesFirst
  return favoritesViews.find(({ id }) => id === saved)?.id ?? 'albums'
}

export async function saveFavoritesFirst(db: Firestore, favoritesFirst: FavoritesView) {
  await setDoc(site(db), { favoritesFirst })
}
