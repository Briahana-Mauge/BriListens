import { collection, doc, getDoc, getDocs, query, where, writeBatch, type DocumentReference, type Firestore, type Timestamp } from 'firebase/firestore'
import { listAlbums } from './albums.ts'
import { removeAllPicks } from './picks.ts'

// Firestore allows 500 changes at once.
const atOnce = 400

// Every comment, suggestion, and rating by one person, and their Stats page layouts.
async function findPosts(db: Firestore, uid: string): Promise<DocumentReference[]> {
  const [albums, hidden, layouts, ...posted] = await Promise.all([
    listAlbums(db),
    getDoc(doc(db, 'settings', 'hiddenAlbums')),
    getDoc(doc(db, 'layouts', uid)),
    ...['comments', 'suggestions'].map((name) => getDocs(query(collection(db, name), where('uid', '==', uid)))),
  ])
  const albumIds = new Set([...albums.map(({ id }) => id), ...((hidden.data()?.ids as string[] | undefined) ?? [])])
  const ratings = await Promise.all([...albumIds].map((id) => getDoc(doc(db, 'albums', id, 'ratings', uid))))
  return [...posted.flatMap(({ docs }) => docs), ...[layouts, ...ratings].filter((found) => found.exists())].map(({ ref }) => ref)
}

// Deletes everything a visitor saved here. Their sign-in record is separate, in auth.ts.
// If it stops partway, running it again picks up what is left.
export async function deleteEverything(db: Firestore, uid: string) {
  const person = (await getDoc(doc(db, 'users', uid))).data()
  const refs = await findPosts(db, uid)
  for (let start = 0; start < refs.length; start += atOnce) {
    const batch = writeBatch(db)
    refs.slice(start, start + atOnce).forEach((ref) => batch.delete(ref))
    await batch.commit()
  }
  await removeAllPicks(db, uid)
  // Nobody has to pick a username just to rate.
  if (!person) return
  // The rules keep the username for 30 seconds after a post.
  const sincePost = Date.now() - ((person.lastPostAt as Timestamp | undefined)?.toMillis() ?? 0)
  if (sincePost < 31_000) await new Promise((done) => setTimeout(done, Math.min(31_000 - sincePost, 31_000)))
  const batch = writeBatch(db)
  batch.delete(doc(db, 'users', uid))
  batch.delete(doc(db, 'usernames', (person.username as string).toLowerCase()))
  await batch.commit()
}
