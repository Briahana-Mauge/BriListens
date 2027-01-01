import { setCommented } from './albumCopy.ts'
import {
  collection,
  deleteDoc,
  doc,
  getCountFromServer,
  getDocs,
  query,
  serverTimestamp,
  updateDoc,
  where,
  writeBatch,
  type Firestore,
  type Query,
  type Timestamp,
} from 'firebase/firestore'

export interface Comment {
  id: string
  albumId: string
  uid: string
  username: string
  text: string
  // Until I approve it, only the person who wrote it and I can see it.
  approved: boolean
  createdAt: Timestamp
}

export const maxCommentLength = 1000

const comments = (db: Firestore) => collection(db, 'comments')

async function load(wanted: Query): Promise<Comment[]> {
  const found = await getDocs(wanted)
  return found.docs.map((item) => ({ ...(item.data() as Omit<Comment, 'id'>), id: item.id }))
}

const newestFirst = (a: Comment, b: Comment) => b.createdAt.toMillis() - a.createdAt.toMillis()

// The approved ones, plus the visitor's own that are still waiting.
export async function getComments(db: Firestore, albumId: string, uid?: string): Promise<Comment[]> {
  const onAlbum = where('albumId', '==', albumId)
  const [approved, mine] = await Promise.all([
    load(query(comments(db), onAlbum, where('approved', '==', true))),
    uid ? load(query(comments(db), onAlbum, where('uid', '==', uid))) : [],
  ])
  return [...new Map([...approved, ...mine].map((comment) => [comment.id, comment])).values()].sort(newestFirst)
}

export function hasLink(text: string) {
  return /https?:|www\.|\.(com|net|org|io|ru|xyz|shop|site|online|info|biz|link|top|club)\b/i.test(text)
}

// Returns a message to show if it cannot be posted. The Firestore rules check this too.
export function commentProblem(text: string): string | null {
  if (!text.trim()) return 'Write something first.'
  if (text.length > maxCommentLength) return `Keep it under ${maxCommentLength} characters.`
  if (hasLink(text)) return "Links aren't allowed here."
  return null
}

// Saved together with the time of this post, which is how the rules hold people to one every 30 seconds.
export async function addComment(
  db: Firestore,
  { albumId, uid, username, text, approved }: Pick<Comment, 'albumId' | 'uid' | 'username' | 'text' | 'approved'>,
) {
  const comment = doc(comments(db))
  const batch = writeBatch(db)
  batch.set(comment, { albumId, uid, username, text: text.trim(), approved, createdAt: serverTimestamp() })
  batch.update(doc(db, 'users', uid), { lastPostAt: serverTimestamp(), lastPostId: comment.id })
  await batch.commit()
  // Mine are approved already. Only I can change the copy, and the comment is saved either way.
  if (approved) await setCommented(db, albumId, true).catch(console.error)
}

// An edited comment waits for approval again. Mine never have to.
export async function editComment(db: Firestore, id: string, text: string, approved: boolean) {
  await updateDoc(doc(db, 'comments', id), { text: text.trim(), approved })
}

export async function deleteComment(db: Firestore, id: string) {
  await deleteDoc(doc(db, 'comments', id))
}

// The rest are only for me, in Admin.
export async function getWaitingComments(db: Firestore): Promise<Comment[]> {
  return (await load(query(comments(db), where('approved', '==', false)))).sort(newestFirst).reverse()
}

export async function countWaitingComments(db: Firestore): Promise<number> {
  return (await getCountFromServer(query(comments(db), where('approved', '==', false)))).data().count
}

export async function approveComment(db: Firestore, { id, albumId }: Pick<Comment, 'id' | 'albumId'>) {
  await updateDoc(doc(db, 'comments', id), { approved: true })
  await setCommented(db, albumId, true).catch(console.error)
}

// The IDs of every album with a comment people can see.
export async function getCommentedAlbums(db: Firestore): Promise<Set<string>> {
  return new Set((await load(query(comments(db), where('approved', '==', true)))).map(({ albumId }) => albumId))
}

// Frees a rude username and deletes everything posted under it. They can pick a new one.
export async function removePerson(db: Firestore, uid: string, username: string) {
  const posted = await Promise.all(
    ['comments', 'suggestions'].map((name) => getDocs(query(collection(db, name), where('uid', '==', uid)))),
  )
  const batch = writeBatch(db)
  posted.flatMap((found) => found.docs).forEach((item) => batch.delete(item.ref))
  batch.delete(doc(db, 'users', uid))
  batch.delete(doc(db, 'usernames', username.toLowerCase()))
  await batch.commit()
  // Takes the comments icon off any album that has none left.
  const albumIds = new Set(posted[0].docs.map((item) => item.data().albumId as string))
  const left = await getCommentedAlbums(db)
  for (const albumId of albumIds) await setCommented(db, albumId, left.has(albumId)).catch(console.error)
}
