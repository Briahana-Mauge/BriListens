// Runs the site's own comment functions against the emulator, under the real rules.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { addComment, approveComment, commentProblem, countWaitingComments, deleteComment, editComment, getComments, getWaitingComments, removePerson } from '../src/comments.ts'
import { addAlbum, albumIcons, checkOwnerWith, listAlbums, noteComments, updateAlbum } from '../src/albums.ts'
import { claimUsername, getUsername } from '../src/usernames.ts'

const rules = readFileSync('firestore.rules', 'utf8')
const OWNER = rules.match(/request\.auth\.uid in \['([^']+)'/)?.[1]
let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const anyone = () => env.unauthenticatedContext().firestore()
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
after(async () => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'albums/a1'), { title: 'Goodies' }))
})
const texts = (list) => list.map((comment) => comment.text)

test('from posting to approval, editing, and removing a person', async () => {
  await claimUsername(as('amy'), 'amy', 'Amy_L')
  await addComment(as('amy'), { albumId: 'a1', uid: 'amy', username: 'Amy_L', text: ' No skips! ', approved: false })
  assert.deepEqual(texts(await getComments(as('amy'), 'a1', 'amy')), ['No skips!'])
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), [])
  assert.equal(await countWaitingComments(as(OWNER)), 1)

  const [waiting] = await getWaitingComments(as(OWNER))
  await approveComment(as(OWNER), waiting)
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), ['No skips!'])
  assert.equal(await countWaitingComments(as(OWNER)), 0)

  await editComment(as('amy'), waiting.id, 'One skip', false)
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), [])
  assert.deepEqual(texts(await getComments(as('amy'), 'a1', 'amy')), ['One skip'])

  await removePerson(as(OWNER), 'amy', 'Amy_L')
  assert.equal(await getUsername(as('amy'), 'amy'), null)
  assert.deepEqual(await getWaitingComments(as(OWNER)), [])
  assert.equal(await claimUsername(as('bob'), 'bob', 'amy_l'), null)
})

test('explains what is wrong with a comment', () => {
  assert.match(commentProblem('  '), /Write something/)
  assert.match(commentProblem('a'.repeat(1001)), /1000/)
  assert.match(commentProblem('see spam.com'), /Links/)
  assert.equal(commentProblem('F.A.M.E. is a classic'), null)
})

test('the collection knows which albums have comments and notes', async () => {
  checkOwnerWith(async () => true)
  const input = { title: 'Goodies', artist: 'Ciara', edition: 'Deluxe', label: '', explicitness: 'na', year: 2004, genre: '', artworkUrl: '', myNotes: 'My favorite', favorite: false }
  await env.clearFirestore()
  const id = await addAlbum(as(OWNER), input)
  const quiet = await addAlbum(as(OWNER), { ...input, title: 'Quiet', edition: '', myNotes: '  ' })
  const openAdmin = () => listAlbums(as(OWNER), { fresh: true })
  await openAdmin()
  const icons = async (wanted) => albumIcons((await listAlbums(anyone())).find((album) => album.id === wanted))
  assert.deepEqual(await icons(id), ['deluxe', 'notes'])

  // Waiting for me, so nobody else can tell.
  await claimUsername(as('amy'), 'amy', 'Amy_L')
  await addComment(as('amy'), { albumId: id, uid: 'amy', username: 'Amy_L', text: 'Yes!', approved: false })
  await openAdmin()
  assert.deepEqual(await icons(id), ['deluxe', 'notes'])
  const [waiting] = await getWaitingComments(as(OWNER))
  await approveComment(as(OWNER), waiting)
  assert.deepEqual(await icons(id), ['deluxe', 'notes', 'comments'])
  assert.deepEqual(await icons(quiet), [])

  // Editing the CD keeps it, and it is never saved with the album.
  await updateAlbum(as(OWNER), id, { ...input, myNotes: '' })
  assert.deepEqual(await icons(id), ['deluxe', 'comments'])
  assert.ok(!('hasComments' in (await getDoc(doc(as(OWNER), 'albums', id))).data()))
  // Deleting my own comment takes the icon off for everyone, once the album page sees none are left.
  const [{ id: commentId }] = await getComments(anyone(), id)
  const mine = as(OWNER)
  await listAlbums(mine)
  await noteComments(mine, id, true)
  assert.deepEqual(await icons(id), ['deluxe', 'comments'])
  await deleteComment(mine, commentId)
  await noteComments(mine, id, (await getComments(mine, id)).length > 0)
  assert.deepEqual(await icons(id), ['deluxe'])
  assert.ok(!(await listAlbums(mine)).find((album) => album.id === id).hasComments)

  // So does removing a person, but only from albums with nobody else's comments.
  await claimUsername(as('bob'), 'bob', 'bob_1')
  await env.withSecurityRulesDisabled(async (context) => {
    for (const [name, uid, albumId] of [['c1', 'amy', id], ['c2', 'bob', id], ['c3', 'amy', quiet]]) await setDoc(doc(context.firestore(), 'comments', name), { uid, albumId, text: 'Hi', approved: true })
  })
  await openAdmin()
  assert.deepEqual(await icons(quiet), ['comments'])
  await removePerson(as(OWNER), 'amy', 'Amy_L')
  assert.deepEqual(await icons(quiet), [])
  assert.deepEqual(await icons(id), ['deluxe', 'comments'])

  // A visitor who deletes the last one sees it go too. Opening Admin fixes it for everyone else.
  checkOwnerWith(async () => false)
  const bob = as('bob')
  await listAlbums(bob)
  await deleteComment(bob, 'c2')
  await noteComments(bob, id, false)
  assert.ok(!(await listAlbums(bob)).find((album) => album.id === id).hasComments)
  checkOwnerWith(async () => true)
  await openAdmin()
  assert.deepEqual(await icons(id), ['deluxe'])
  checkOwnerWith(async () => false)
})
