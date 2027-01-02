import { doc, getDoc, runTransaction, writeBatch, type Firestore, type Transaction } from 'firebase/firestore'

// The albums someone marked as a favorite, one they own, or one they want. Their lists are private.
// The totals everyone sees are kept apart, in pickCounts, and the rules make the two match.
export type PickKind = 'favorite' | 'own' | 'want'
export const pickKinds: PickKind[] = ['favorite', 'own', 'want']
// Album IDs, the latest first.
export type Picks = Record<PickKind, string[]>
export type PickCounts = Record<PickKind, number>

const noPicks = (): Picks => ({ favorite: [], own: [], want: [] })
const noCounts = (): PickCounts => ({ favorite: 0, own: 0, want: 0 })
const picksRef = (db: Firestore, uid: string) => doc(db, 'picks', uid)
const countsRef = (db: Firestore, albumId: string) => doc(db, 'pickCounts', albumId)

// Kept while they flip through CDs, so each album does not ask again.
let kept: { uid: string; picks: Promise<Picks> } | null = null

export function getPicks(db: Firestore, uid: string): Promise<Picks> {
  if (kept?.uid === uid) return kept.picks
  const picks = getDoc(picksRef(db, uid)).then((saved) => ({ ...noPicks(), ...(saved.data() as Picks | undefined) }))
  kept = { uid, picks }
  // Forget a failure, so the next page tries again.
  picks.catch(() => {
    if (kept?.picks === picks) kept = null
  })
  return picks
}

export async function getPickCounts(db: Firestore, albumId: string): Promise<PickCounts> {
  return { ...noCounts(), ...((await getDoc(countsRef(db, albumId))).data() as PickCounts | undefined) }
}

// What the lists look like after clicking one. Owning a CD and still wanting it can't both be true.
export function afterPick(picks: Picks, albumId: string, kind: PickKind): Picks {
  const without = (list: string[]) => list.filter((id) => id !== albumId)
  const isPicked = picks[kind].includes(albumId)
  const next = { ...picks, [kind]: isPicked ? without(picks[kind]) : [albumId, ...picks[kind]] }
  if (!isPicked && kind === 'own') next.want = without(picks.want)
  if (!isPicked && kind === 'want') next.own = without(picks.own)
  return next
}

// Saves the lists and the album's totals together, so they never disagree.
async function change(db: Firestore, uid: string, albumId: string, toNext: (picks: Picks) => Picks) {
  const result = await runTransaction(db, async (transaction: Transaction) => {
    const [savedPicks, savedCounts] = await Promise.all([transaction.get(picksRef(db, uid)), transaction.get(countsRef(db, albumId))])
    const { favorite, own, want } = { ...noPicks(), ...(savedPicks.data() as Picks | undefined) }
    const before: Picks = { favorite, own, want }
    const next = toNext(before)
    const counts = { ...noCounts(), ...(savedCounts.data() as PickCounts | undefined) }
    for (const kind of pickKinds) counts[kind] += Number(next[kind].includes(albumId)) - Number(before[kind].includes(albumId))
    // `last` tells the rules which album this is about.
    transaction.set(picksRef(db, uid), { ...next, last: albumId })
    // An album I deleted has no totals left to change.
    const isAdding = pickKinds.some((kind) => next[kind].length > before[kind].length)
    if (savedCounts.exists() || isAdding) transaction.set(countsRef(db, albumId), counts)
    return { picks: next, counts }
  })
  kept = { uid, picks: Promise.resolve(result.picks) }
  return result
}

export const pickAlbum = (db: Firestore, uid: string, albumId: string, kind: PickKind) =>
  change(db, uid, albumId, (picks) => afterPick(picks, albumId, kind))

// For deleting an account. Takes them off one album at a time, so the totals stay right.
export async function removeAllPicks(db: Firestore, uid: string) {
  const saved = await getDoc(picksRef(db, uid))
  if (!saved.exists()) return
  const picks = saved.data() as Picks
  for (const albumId of new Set(pickKinds.flatMap((kind) => picks[kind]))) {
    const without = (list: string[]) => list.filter((id) => id !== albumId)
    await change(db, uid, albumId, ({ favorite, own, want }) => ({ favorite: without(favorite), own: without(own), want: without(want) }))
  }
  const batch = writeBatch(db)
  batch.delete(picksRef(db, uid))
  await batch.commit()
  kept = null
}
