// Runs the site's own rating functions against the emulator, under the real rules.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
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
