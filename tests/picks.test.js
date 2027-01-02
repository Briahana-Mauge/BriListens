import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { deleteEverything } from '../src/account.ts'
import { deleteAlbum } from '../src/albums.ts'
import { getPickCounts, getPicks, pickAlbum, removeAllPicks } from '../src/picks.ts'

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
  await env.withSecurityRulesDisabled(async (context) => {
    for (const id of ['a1', 'a2']) await setDoc(doc(context.firestore(), 'albums', id), { title: id, artist: 'x', year: 2000 })
  })
})
const lists = { favorite: [], own: [], want: [] }
const zero = { favorite: 0, own: 0, want: 0 }
const both = (db, uid, albumId, picks, counts) => {
  const batch = writeBatch(db)
  batch.set(doc(db, 'picks', uid), { ...lists, ...picks, last: albumId })
  batch.set(doc(db, 'pickCounts', albumId), { ...zero, ...counts })
  return batch.commit()
}

test('totals go up and down with the lists', async () => {
  const alice = as('alice')
  await pickAlbum(alice, 'alice', 'a1', 'favorite')
  await pickAlbum(alice, 'alice', 'a1', 'want')
  await pickAlbum(as('bob'), 'bob', 'a1', 'want')
  assert.deepEqual(await getPickCounts(anyone(), 'a1'), { favorite: 1, own: 0, want: 2 })
  // Buying it takes it off the want list.
  const { picks } = await pickAlbum(alice, 'alice', 'a1', 'own')
  assert.deepEqual(picks, { favorite: ['a1'], own: ['a1'], want: [] })
  assert.deepEqual(await getPickCounts(anyone(), 'a1'), { favorite: 1, own: 1, want: 1 })
  await pickAlbum(alice, 'alice', 'a1', 'own')
  await pickAlbum(alice, 'alice', 'a2', 'favorite')
  assert.deepEqual((await getPicks(alice, 'alice')).favorite, ['a2', 'a1'])
  assert.deepEqual(await getPickCounts(anyone(), 'a1'), { favorite: 1, own: 0, want: 1 })
})

test('nobody else can see or change a list', async () => {
  await pickAlbum(as('alice'), 'alice', 'a1', 'own')
  for (const db of [as('bob'), as(OWNER), anyone()]) {
    await assertFails(getDoc(doc(db, 'picks/alice')))
    await assertFails(getDocs(collection(db, 'picks')))
    await assertFails(both(db, 'alice', 'a1', {}, {}))
    await assertFails(deleteDoc(doc(db, 'picks/alice')))
  }
})

test('nobody can make the totals wrong', async () => {
  const alice = as('alice')
  // Only one half, or more than one person's worth.
  await assertFails(setDoc(doc(alice, 'pickCounts/a1'), { ...zero, want: 1 }))
  await assertFails(setDoc(doc(alice, 'picks/alice'), { ...lists, want: ['a1'], last: 'a1' }))
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1'] }, { want: 2 }))
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1'] }, { want: 1, own: 1 }))
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1'], own: ['a1'] }, { want: 1, own: 1 }))
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1', 'a1'] }, { want: 1 }))
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1', 'a2'] }, { want: 1 }))
  await assertFails(both(alice, 'alice', 'nope', { want: ['nope'] }, { want: 1 }))
  await assertSucceeds(both(alice, 'alice', 'a1', { want: ['a1'] }, { want: 1 }))
  // Saving the same thing again adds nothing.
  await assertFails(both(alice, 'alice', 'a1', { want: ['a1'] }, { want: 2 }))
  await assertFails(setDoc(doc(alice, 'pickCounts/a1'), { ...zero, want: 9 }))
  await assertFails(deleteDoc(doc(alice, 'pickCounts/a1')))
  // Leaving without taking the totals along.
  await assertFails(deleteDoc(doc(alice, 'picks/alice')))
  await assertFails(setDoc(doc(alice, 'picks/alice'), { ...lists, last: 'a1' }))
})

test('deleting an account takes its picks out of the totals', async () => {
  for (const uid of ['alice', 'bob']) for (const id of ['a1', 'a2']) await pickAlbum(as(uid), uid, id, 'own')
  await pickAlbum(as('alice'), 'alice', 'a1', 'favorite')
  await deleteEverything(as('alice'), 'alice')
  assert.equal((await getDoc(doc(as('alice'), 'picks/alice'))).exists(), false)
  for (const id of ['a1', 'a2']) assert.deepEqual(await getPickCounts(anyone(), id), { ...zero, own: 1 })
})

test('an album I delete can still be taken off a list', async () => {
  await pickAlbum(as('alice'), 'alice', 'a1', 'want')
  await deleteAlbum(as(OWNER), 'a1')
  assert.deepEqual(await getPickCounts(anyone(), 'a1'), zero)
  await removeAllPicks(as('alice'), 'alice')
  assert.equal((await getDoc(doc(as('alice'), 'picks/alice'))).exists(), false)
})
