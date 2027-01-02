// Runs the site's own rating functions against the emulator, under the real rules.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { compareRatings } from '../src/comparing.ts'
import { getMyRating, getVisitorRatings, removeRating, saveRating } from '../src/ratings.ts'

let env
const as = (uid) => env.authenticatedContext(uid).firestore()
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
after(async () => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'albums/a1'), { title: 'Goodies' }))
})

test('averages everyone, and changing a rating does not count twice', async () => {
  const anyone = env.unauthenticatedContext().firestore()
  assert.deepEqual(await getVisitorRatings(anyone, 'a1'), { count: 0, average: null })
  await saveRating(as('alice'), 'a1', 'alice', 2)
  await saveRating(as('bob'), 'a1', 'bob', 4.5)
  await saveRating(as('alice'), 'a1', 'alice', 3.5)
  assert.equal(await getMyRating(as('alice'), 'a1', 'alice'), 3.5)
  assert.deepEqual(await getVisitorRatings(anyone, 'a1'), { count: 2, average: 4 })
  await removeRating(as('alice'), 'a1', 'alice')
  assert.equal(await getMyRating(as('alice'), 'a1', 'alice'), null)
  assert.deepEqual(await getVisitorRatings(anyone, 'a1'), { count: 1, average: 4.5 })
})

test('compares with their own ratings once they have five, and the average until then', async () => {
  const albums = [1, 2, 3, 4, 5, 6].map((number) => ({ id: `c${number}`, title: `${number}`, myRating: 4 }))
  await env.withSecurityRulesDisabled(async (context) => {
    for (const { id } of albums) await setDoc(doc(context.firestore(), 'albums', id), { title: id })
  })
  const anyone = env.unauthenticatedContext().firestore()
  for (const { id } of albums.slice(0, 4)) await saveRating(as('alice'), id, 'alice', 2)
  await saveRating(as('bob'), 'c1', 'bob', 5)
  for (const album of albums) album.visitorAverage = (await getVisitorRatings(anyone, album.id)).average ?? undefined
  const before = await compareRatings(as('alice'), albums, 'alice')
  assert.deepEqual([before.isPersonal, before.own, before.rated.length, before.rated[0].theirs], [false, 4, 4, 3.5])
  assert.ok(['c5', 'c6'].includes(before.next.id))
  await saveRating(as('alice'), 'c5', 'alice', 1)
  const after = await compareRatings(as('alice'), albums, 'alice')
  assert.deepEqual([after.isPersonal, after.rated.length, after.rated[0].theirs], [true, 5, 2])
  // Signed out, and an album I have not rated.
  const signedOut = await compareRatings(anyone, [...albums, { id: 'a1', title: 'x' }])
  assert.deepEqual([signedOut.isPersonal, signedOut.own, signedOut.rated.length], [false, undefined, 4])
})

test('remembers their own ratings, and keeps up when they change one', async () => {
  const alice = as('alice')
  assert.equal(await getMyRating(alice, 'a1', 'alice'), null)
  await saveRating(alice, 'a1', 'alice', 3)
  assert.equal(await getMyRating(alice, 'a1', 'alice'), 3)
  await env.clearFirestore()
  // Gone from the database, so this can only come from memory.
  assert.equal(await getMyRating(alice, 'a1', 'alice'), 3)
  assert.equal(await getMyRating(alice, 'a1', 'bob'), null)
})
