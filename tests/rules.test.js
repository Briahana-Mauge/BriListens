import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, query, serverTimestamp, setDoc, updateDoc, where } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, describe, test } from 'node:test'

const rules = readFileSync('firestore.rules', 'utf8')
// Read the owner IDs from the rules, so the tests follow the list there.
const list = rules.match(/request\.auth\.uid in \[([^\]]+)\]/)?.[1] ?? ''
const OWNERS = [...list.matchAll(/'([^']+)'/g)].map((match) => match[1])
assert.equal(OWNERS.length, 3, 'firestore.rules should list three owners')
const OWNER = OWNERS[0]

let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const anon = () => env.unauthenticatedContext().firestore()

const comment = (extra = {}) => ({ uid: 'alice', displayName: 'Alice', text: 'Great', approved: false, createdAt: serverTimestamp(), ...extra })
const suggestion = (extra = {}) => ({ uid: 'alice', displayName: 'Alice', albumTitle: 'Rumours', artist: 'Fleetwood Mac', reason: 'Classic', status: 'new', createdAt: serverTimestamp(), ...extra })

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
after(async () => env?.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'albums/a1'), { title: 'Rumours' })
    await setDoc(doc(db, 'albums/a1/comments/ok'), { uid: 'bob', approved: true })
    await setDoc(doc(db, 'albums/a1/comments/pending'), { uid: 'alice', approved: false })
    await setDoc(doc(db, 'albums/a1/plusOnes/bob'), { createdAt: new Date() })
    await setDoc(doc(db, 'suggestions/s1'), { uid: 'alice', status: 'new' })
  })
})

describe('albums', () => {
  test('anyone can read', async () => {
    await assertSucceeds(getDoc(doc(anon(), 'albums/a1')))
    await assertSucceeds(getDocs(collection(anon(), 'albums')))
  })
  test('only the owner can write', async () => {
    await assertFails(setDoc(doc(anon(), 'albums/a2'), { title: 'x' }))
    await assertFails(setDoc(doc(as('alice'), 'albums/a2'), { title: 'x' }))
    await assertFails(updateDoc(doc(as('alice'), 'albums/a1'), { title: 'x' }))
    await assertFails(deleteDoc(doc(as('alice'), 'albums/a1')))
    await assertSucceeds(setDoc(doc(as(OWNER), 'albums/a2'), { title: 'x' }))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'albums/a2')))
  })
})

describe('owner accounts', () => {
  test('each one can write albums and read suggestions', async () => {
    for (const uid of OWNERS) {
      await assertSucceeds(setDoc(doc(as(uid), 'albums/mine'), { title: 'x' }))
      await assertSucceeds(deleteDoc(doc(as(uid), 'albums/mine')))
      await assertSucceeds(getDoc(doc(as(uid), 'suggestions/s1')))
    }
  })
})

describe('comments', () => {
  const path = 'albums/a1/comments'
  test('the public sees approved comments only', async () => {
    await assertSucceeds(getDoc(doc(anon(), `${path}/ok`)))
    await assertFails(getDoc(doc(anon(), `${path}/pending`)))
    await assertFails(getDoc(doc(as('alice'), `${path}/pending`)))
    await assertSucceeds(getDocs(query(collection(anon(), path), where('approved', '==', true))))
    await assertFails(getDocs(collection(anon(), path)))
    await assertSucceeds(getDocs(collection(as(OWNER), path)))
  })
  test('a signed-in visitor can post an unapproved comment', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), `${path}/new`), comment()))
  })
  test('bad comments are rejected', async () => {
    await assertFails(setDoc(doc(anon(), `${path}/x`), comment()))
    const bad = [{ approved: true }, { uid: 'bob' }, { text: '' }, { text: 'a'.repeat(1001) }, { displayName: 'a'.repeat(81) }, { extra: 1 }, { createdAt: new Date(2000, 0, 1) }]
    for (const [i, change] of bad.entries()) {
      await assertFails(setDoc(doc(as('alice'), `${path}/bad${i}`), comment(change)))
    }
  })
  test('only the owner can approve or delete', async () => {
    await assertFails(updateDoc(doc(as('alice'), `${path}/pending`), { approved: true }))
    await assertFails(deleteDoc(doc(as('alice'), `${path}/pending`)))
    await assertSucceeds(updateDoc(doc(as(OWNER), `${path}/pending`), { approved: true }))
    await assertSucceeds(deleteDoc(doc(as(OWNER), `${path}/pending`)))
  })
})

describe('plus-ones', () => {
  const path = 'albums/a1/plusOnes'
  test('a visitor can add and remove only their own', async () => {
    await assertFails(setDoc(doc(anon(), `${path}/alice`), { createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('alice'), `${path}/carol`), { createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('alice'), `${path}/alice`), { createdAt: serverTimestamp(), extra: 1 }))
    await assertSucceeds(setDoc(doc(as('alice'), `${path}/alice`), { createdAt: serverTimestamp() }))
    await assertFails(setDoc(doc(as('alice'), `${path}/alice`), { createdAt: serverTimestamp() }))
    await assertFails(deleteDoc(doc(as('alice'), `${path}/bob`)))
    await assertSucceeds(deleteDoc(doc(as('alice'), `${path}/alice`)))
  })
  test('anyone can read them', async () => {
    await assertSucceeds(getDocs(collection(anon(), path)))
  })
})

describe('suggestions', () => {
  test('a signed-in visitor can create a new one', async () => {
    await assertSucceeds(setDoc(doc(as('alice'), 'suggestions/n'), suggestion()))
  })
  test('bad suggestions are rejected', async () => {
    await assertFails(setDoc(doc(anon(), 'suggestions/x'), suggestion()))
    const bad = [{ status: 'added' }, { uid: 'bob' }, { reason: '' }, { artist: 'a'.repeat(201) }, { extra: 1 }]
    for (const [i, change] of bad.entries()) {
      await assertFails(setDoc(doc(as('alice'), `suggestions/bad${i}`), suggestion(change)))
    }
  })
  test('only the owner can read, update or delete', async () => {
    await assertFails(getDoc(doc(as('alice'), 'suggestions/s1')))
    await assertFails(updateDoc(doc(as('alice'), 'suggestions/s1'), { status: 'added' }))
    await assertFails(deleteDoc(doc(as('alice'), 'suggestions/s1')))
    await assertSucceeds(getDoc(doc(as(OWNER), 'suggestions/s1')))
    await assertSucceeds(updateDoc(doc(as(OWNER), 'suggestions/s1'), { status: 'listened' }))
    await assertSucceeds(deleteDoc(doc(as(OWNER), 'suggestions/s1')))
  })
})

describe('everything else', () => {
  test('is closed, including ratings until Milestone 6', async () => {
    await assertFails(getDoc(doc(anon(), 'private/x')))
    await assertFails(setDoc(doc(as('alice'), 'albums/a1/ratings/alice'), { stars: 5 }))
  })
})
