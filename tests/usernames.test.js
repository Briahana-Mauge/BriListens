import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { claimUsername, getUsername } from '../src/usernames.ts'

let env
const as = (uid) => env.authenticatedContext(uid).firestore()

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
after(async () => env?.cleanup())
beforeEach(async () => env.clearFirestore())

test('saves a username and reads it back', async () => {
  assert.equal(await getUsername(as('alice'), 'alice'), null)
  assert.equal(await claimUsername(as('alice'), 'alice', 'DJ_Kay'), null)
  assert.equal(await getUsername(as('alice'), 'alice'), 'DJ_Kay')
})

test('explains what is wrong with a name', async () => {
  assert.match(await claimUsername(as('alice'), 'alice', 'ab'), /3 to 20/)
  assert.match(await claimUsername(as('alice'), 'alice', 'has space'), /letters, numbers/)
  assert.match(await claimUsername(as('alice'), 'alice', 'Bri'), /isn't available/)
  await claimUsername(as('bob'), 'bob', 'dj_kay')
  assert.match(await claimUsername(as('alice'), 'alice', 'DJ_Kay'), /already has/)
})
