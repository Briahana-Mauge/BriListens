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
import { plainText } from './artists.ts'
import { hasLink } from './comments.ts'

// New means it is on my list. In Admin I call secondListen "Passed".
export type SuggestionStatus = 'new' | 'impossible' | 'noCd' | 'secondListen' | 'listened' | 'added'

// What everyone sees.
export const statusNames: Record<SuggestionStatus, string> = {
  new: 'On the list',
  impossible: 'Impossible to find',
  noCd: 'Never made on CD',
  secondListen: 'Needs a second listen',
  listened: 'Listened',
  added: 'In the collection',
}

export const statusMeanings: Record<SuggestionStatus, string> = {
  new: "Bri has seen it, but hasn't listened yet.",
  impossible: "Bri can't find a copy of her desired edition.",
  noCd: 'It only came out on streaming or vinyl.',
  secondListen: "It didn't click for Bri the first time.",
  listened: "Bri has heard it, but doesn't own the CD.",
  added: 'Bri owns it now! Click the label to see it.',
}

export interface PickedAlbum {
  title: string
  artist: string
  // Left out when they typed the album in.
  artworkUrl?: string
  itunesCollectionId?: number
}

export interface Suggestion extends PickedAlbum {
  id: string
  uid: string
  username: string
  // Empty when they did not give one.
  reason: string
  // Until I approve it, only the person who sent it and I can see it.
  approved: boolean
  status: SuggestionStatus
  createdAt: Timestamp
}

export const maxReasonLength = 500

const suggestions = (db: Firestore) => collection(db, 'suggestions')
const history = (db: Firestore) => collection(db, 'suggestionHistory')

async function load(wanted: Query): Promise<Suggestion[]> {
  const found = await getDocs(wanted)
  return found.docs.map((item) => ({ ...(item.data() as Omit<Suggestion, 'id'>), id: item.id }))
}

const oldestFirst = (a: Suggestion, b: Suggestion) => a.createdAt.toMillis() - b.createdAt.toMillis()

// The approved ones, plus the visitor's own that are still waiting.
export async function getSuggestions(db: Firestore, uid?: string): Promise<Suggestion[]> {
  const [approved, mine] = await Promise.all([
    load(query(suggestions(db), where('approved', '==', true))),
    uid ? load(query(suggestions(db), where('uid', '==', uid))) : [],
  ])
  return [...new Map([...approved, ...mine].map((item) => [item.id, item])).values()].sort(oldestFirst)
}

// The same for every version of an album, so "Goodies" and "Goodies (Deluxe)" count as one.
export function albumKey({ title, artist }: { title: string; artist: string }) {
  const plain = plainText(title.replace(/ - (Single|EP)$/i, ''))
  return `${plain.replace(/\s*[([][^)\]]*[)\]]/g, '').trim() || plain}|${plainText(artist)}`
}

export interface SuggestedAlbum extends PickedAlbum {
  key: string
  status: SuggestionStatus
  // Everyone who suggested it, first one first.
  from: Suggestion[]
}

const progress: SuggestionStatus[] = ['new', 'impossible', 'noCd', 'secondListen', 'listened', 'added']

// Puts suggestions for the same album together. The newest album comes first.
export function groupByAlbum(list: Suggestion[]): SuggestedAlbum[] {
  const groups = new Map<string, Suggestion[]>()
  for (const item of list) {
    const key = albumKey(item)
    groups.set(key, [...(groups.get(key) ?? []), item])
  }
  return [...groups]
    .map(([key, from]) => {
      // Prefers one that came from Apple, because it has the cover.
      const { title, artist, artworkUrl, itunesCollectionId } = from.find((item) => item.artworkUrl) ?? from[0]
      // Someone suggesting it again does not put it back on my list.
      const furthest = Math.max(...from.map((item) => progress.indexOf(item.status)))
      return { key, title, artist, artworkUrl, itunesCollectionId, status: progress[furthest], from }
    })
    .sort((a, b) => b.from[0].createdAt.toMillis() - a.from[0].createdAt.toMillis())
}

// The buttons on the page, in this order. "All" shows the groups in this order too.
export const labelGroups: { name: string; statuses: SuggestionStatus[] }[] = [
  { name: 'On the list', statuses: ['new'] },
  { name: 'Listened', statuses: ['listened'] },
  { name: 'Needs a second listen', statuses: ['secondListen'] },
  { name: 'In the collection', statuses: ['added'] },
  { name: "Can't get", statuses: ['impossible', 'noCd'] },
]

export const isWaiting = (album: SuggestedAlbum) => album.from.every((item) => !item.approved)

// Grouped by label, and newest to oldest inside each one. A visitor's own waiting ones come first.
export function sortByLabel(albums: SuggestedAlbum[]): SuggestedAlbum[] {
  const place = (album: SuggestedAlbum) =>
    isWaiting(album) ? -1 : labelGroups.findIndex(({ statuses }) => statuses.includes(album.status))
  // They are already newest first, and sorting keeps that order for ties.
  return [...albums].sort((a, b) => place(a) - place(b))
}

// Returns a message to show if it cannot be sent. The Firestore rules check this too.
export function suggestionProblem({ title, artist }: PickedAlbum, reason: string): string | null {
  if (!title.trim() || !artist.trim()) return 'Fill in the album and the artist.'
  if (title.length > 200 || artist.length > 200) return 'That album or artist name is too long.'
  if (reason.length > maxReasonLength) return `Keep it under ${maxReasonLength} characters.`
  if ([title, artist, reason].some(hasLink)) return "Links aren't allowed here."
  return null
}

type NewSuggestion = { album: PickedAlbum; uid: string; username: string; reason: string; approved: boolean }

// Saved together with the time of this post, like a comment, so the 30-second wait covers both.
export async function addSuggestion(db: Firestore, { album, uid, username, reason, approved }: NewSuggestion) {
  const suggestion = doc(suggestions(db))
  const batch = writeBatch(db)
  batch.set(suggestion, {
    uid,
    username,
    title: album.title.trim(),
    artist: album.artist.trim(),
    // Firestore does not accept undefined.
    ...(album.artworkUrl && { artworkUrl: album.artworkUrl }),
    ...(album.itunesCollectionId && { itunesCollectionId: album.itunesCollectionId }),
    reason: reason.trim(),
    approved,
    status: 'new',
    createdAt: serverTimestamp(),
  })
  // For my history. Never who it was from, because this stays if they delete it or their account.
  batch.set(doc(history(db), suggestion.id), { title: album.title.trim(), artist: album.artist.trim(), suggestedAt: serverTimestamp() })
  batch.update(doc(db, 'users', uid), { lastPostAt: serverTimestamp(), lastPostId: suggestion.id })
  await batch.commit()
}

export async function deleteSuggestion(db: Firestore, id: string) {
  await deleteDoc(doc(db, 'suggestions', id))
}

// The rest are only for me, in Admin.
export async function getWaitingSuggestions(db: Firestore): Promise<Suggestion[]> {
  return (await load(query(suggestions(db), where('approved', '==', false)))).sort(oldestFirst)
}

export async function countWaitingSuggestions(db: Firestore): Promise<number> {
  return (await getCountFromServer(query(suggestions(db), where('approved', '==', false)))).data().count
}

export async function approveSuggestion(db: Firestore, id: string) {
  await updateDoc(doc(db, 'suggestions', id), { approved: true })
}

// Sets it on every suggestion of the album.
export async function setAlbumStatus(db: Firestore, album: SuggestedAlbum, status: SuggestionStatus) {
  const batch = writeBatch(db)
  album.from.forEach(({ id }) => batch.update(doc(db, 'suggestions', id), { status }))
  await batch.commit()
}

export interface PastAlbum {
  key: string
  title: string
  artist: string
  // Every time someone suggested it, oldest first.
  times: { id: string; at: Timestamp }[]
}

// Every album ever suggested, even ones deleted since. The latest comes first.
export async function getHistory(db: Firestore): Promise<PastAlbum[]> {
  const found = (await getDocs(history(db))).docs.map((item) => ({
    ...(item.data() as { title: string; artist: string; suggestedAt: Timestamp }),
    id: item.id,
  }))
  found.sort((a, b) => a.suggestedAt.toMillis() - b.suggestedAt.toMillis())
  const albums = new Map<string, PastAlbum>()
  for (const { id, title, artist, suggestedAt } of found) {
    const key = albumKey({ title, artist })
    const album = albums.get(key) ?? { key, title, artist, times: [] }
    album.times.push({ id, at: suggestedAt })
    albums.set(key, album)
  }
  const latest = ({ times }: PastAlbum) => times[times.length - 1].at.toMillis()
  return [...albums.values()].sort((a, b) => latest(b) - latest(a))
}

export async function removeFromHistory(db: Firestore, album: PastAlbum) {
  const batch = writeBatch(db)
  album.times.forEach(({ id }) => batch.delete(doc(history(db), id)))
  await batch.commit()
}
