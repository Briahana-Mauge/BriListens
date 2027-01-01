// Runs the site's own suggestion functions against the emulator, under the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDocs, serverTimestamp, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { deleteEverything } from '../src/account.ts'
import { removePerson } from '../src/comments.ts'
import {
  addSuggestion, albumKey, approveSuggestion, countWaitingSuggestions, deleteSuggestion, getHistory, getSuggestions, getWaitingSuggestions,
  groupByAlbum, removeFromHistory,
  setAlbumStatus, sortByLabel, suggestionProblem,
} from '../src/suggestions.ts'
import { claimUsername } from '../src/usernames.ts'

const rules = readFileSync('firestore.rules', 'utf8')
const OWNER = rules.match(/request\.auth\.uid in \['([^']+)'/)?.[1]
let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const anyone = () => env.unauthenticatedContext().firestore()
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
after(async () => env?.cleanup())
beforeEach(async () => env.clearFirestore())

test('from suggesting to approval, grouping, and a status', async () => {
  const deluxe = { title: 'CrazySexyCool (Deluxe)', artist: 'TLC', itunesCollectionId: 1, artworkUrl: 'https://is1-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg' }
  for (const [uid, album, reason] of [['amy', { title: 'Crazysexycool', artist: 'TLC' }, ' Red Light Special! '], ['bob', deluxe, '']]) {
    await claimUsername(as(uid), uid, `${uid}_1`)
    await addSuggestion(as(uid), { album, uid, username: `${uid}_1`, reason, approved: false })
  }
  assert.equal(await countWaitingSuggestions(as(OWNER)), 2)
  assert.equal((await getSuggestions(as('amy'), 'amy')).length, 1)
  assert.equal((await getSuggestions(anyone())).length, 0)
  for (const { id } of await getWaitingSuggestions(as(OWNER))) await approveSuggestion(as(OWNER), id)

  const [album, ...rest] = groupByAlbum(await getSuggestions(anyone()))
  assert.equal(rest.length, 0)
  assert.deepEqual(album.from.map((item) => [item.username, item.reason]), [['amy_1', 'Red Light Special!'], ['bob_1', '']])
  assert.equal(album.artworkUrl, deluxe.artworkUrl)

  await setAlbumStatus(as(OWNER), album, 'secondListen')
  assert.equal(groupByAlbum(await getSuggestions(anyone()))[0].status, 'secondListen')
  await setAlbumStatus(as(OWNER), album, 'noCd')
  assert.equal(groupByAlbum(await getSuggestions(anyone()))[0].status, 'noCd')
  await setAlbumStatus(as(OWNER), album, 'listened')
  assert.equal(groupByAlbum(await getSuggestions(anyone()))[0].status, 'listened')

  await removePerson(as(OWNER), 'amy', 'amy_1')
  assert.equal((await getSuggestions(anyone())).length, 1)
})

test('knows which albums are the same', () => {
  const key = (title, artist = 'Brandy') => albumKey({ title, artist })
  assert.equal(key('Full Moon'), key('Full Moon (Deluxe Edition) [Remastered]'))
  assert.equal(key('Full Moon'), key('full moon', 'BRANDY'))
  assert.notEqual(key('Full Moon'), key('Full Moon', 'Monica'))
  assert.notEqual(key('(What)'), key('(Who)'))
})

test('explains what is wrong with a suggestion', () => {
  const album = { title: 'Full Moon', artist: 'Brandy' }
  assert.equal(suggestionProblem(album, ''), null)
  assert.match(suggestionProblem({ ...album, artist: ' ' }, ''), /Fill in/)
  assert.match(suggestionProblem(album, 'a'.repeat(501)), /500/)
  assert.match(suggestionProblem(album, 'on spam.com'), /Links/)
})

test('groups by label, newest to oldest inside each, with waiting ones first', () => {
  const at = (day) => ({ toMillis: () => day })
  const make = (title, day, status, approved = true) => ({ id: title, uid: 'amy', username: 'amy_1', title, artist: 'x', reason: '', approved, status, createdAt: at(day) })
  const list = [
    make('added', 1, 'added'), make('old list', 2, 'new'), make('no cd', 3, 'noCd'), make('listened', 4, 'listened'),
    make('new list', 5, 'new'), make('waiting', 0, 'new', false), make('impossible', 6, 'impossible'),
  ]
  assert.deepEqual(
    sortByLabel(groupByAlbum(list)).map((album) => album.title),
    ['waiting', 'new list', 'old list', 'listened', 'added', 'impossible', 'no cd'],
  )
})

test('the history outlives the suggestion and the account, without saying who', async () => {
  for (const [uid, title] of [['amy', 'Goodies'], ['bob', 'Goodies (Deluxe)'], ['cat', 'Full Moon']]) {
    await claimUsername(as(uid), uid, `${uid}_1`)
    await addSuggestion(as(uid), { album: { title, artist: 'X' }, uid, username: `${uid}_1`, reason: 'Secret reason', approved: false })
  }
  const [{ id }] = await getSuggestions(as('cat'), 'cat')
  await deleteSuggestion(as('cat'), id)
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'users/amy'), { username: 'amy_1' }))
  await deleteEverything(as('amy'), 'amy')

  const past = await getHistory(as(OWNER))
  assert.deepEqual(past.map(({ title, times }) => [title, times.length]), [['Full Moon', 1], ['Goodies', 2]])
  const saved = JSON.stringify((await getDocs(collection(as(OWNER), 'suggestionHistory'))).docs.map((item) => item.data()))
  assert.ok(!/amy|bob|cat|Secret/.test(saved))

  await assertFails(getHistory(as('bob')))
  await assertFails(getHistory(anyone()))
  // Nobody can add to it without a real suggestion.
  await assertFails(setDoc(doc(as('bob'), 'suggestionHistory/fake'), { title: 'Fake', artist: 'X', suggestedAt: serverTimestamp() }))
  await assertFails(removeFromHistory(as('bob'), past[0]))
  await removeFromHistory(as(OWNER), past[1])
  assert.equal((await getHistory(as(OWNER))).length, 1)
})
