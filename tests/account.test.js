import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, getDocs, collection, serverTimestamp, setDoc, deleteDoc, updateDoc, writeBatch } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { deleteEverything } from '../src/account.ts'
import { deleteAlbum, updateAlbum } from '../src/albums.ts'
import { saveRating } from '../src/ratings.ts'
import { claimUsername, getUsername } from '../src/usernames.ts'

const rules = readFileSync('firestore.rules', 'utf8')
const OWNER = rules.match(/request\.auth\.uid in \['([^']+)'/)?.[1]
const input = { title: 'Goodies', artist: 'Ciara', edition: '', label: 'LaFace', explicitness: 'na', year: 2004, genre: 'R&B', artworkUrl: '', myNotes: '', favorite: false }
let env
const as = (uid) => env.authenticatedContext(uid).firestore()
const seed = (work) => env.withSecurityRulesDisabled((context) => work(context.firestore()))
const exists = async (path) => {
  let found
  await seed(async (db) => { found = (await getDoc(doc(db, path))).exists() })
  return found
}

before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
after(async () => env?.cleanup())
beforeEach(async () => {
  await env.clearFirestore()
  await seed(async (db) => {
    for (const id of ['a1', 'a2', 'a3']) await setDoc(doc(db, 'albums', id), input)
    for (const [uid, name] of [['alice', 'Alice_1'], ['bob', 'bob_1']]) {
      await setDoc(doc(db, 'users', uid), { username: name })
      await setDoc(doc(db, 'usernames', name.toLowerCase()), { uid })
      for (const approved of [true, false]) {
        await setDoc(doc(db, 'comments', `${uid}-${approved}`), { uid, albumId: 'a1', text: 'Hi', approved })
        await setDoc(doc(db, 'suggestions', `${uid}-${approved}`), { uid, title: 'X', approved })
      }
      for (const id of ['a1', 'a2']) await setDoc(doc(db, 'albums', id, 'ratings', uid), { stars: 4 })
    }
  })
})

test('deletes all of one person, and nobody else', async () => {
  for (const uid of ['alice', 'bob']) await seed((db) => setDoc(doc(db, 'layouts', uid), { layouts: [], showing: -1 }))
  // Hidden after Alice rated it, so she can no longer see the album.
  await updateAlbum(as(OWNER), 'a2', { ...input, isPrivate: true })
  await deleteEverything(as('alice'), 'alice')
  await seed(async (db) => {
    for (const name of ['comments', 'suggestions']) {
      const left = (await getDocs(collection(db, name))).docs.map((item) => item.data().uid)
      assert.deepEqual(left, ['bob', 'bob'])
    }
  })
  for (const path of ['layouts/alice', 'users/alice', 'usernames/alice_1', 'albums/a1/ratings/alice', 'albums/a2/ratings/alice']) assert.equal(await exists(path), false, path)
  for (const path of ['layouts/bob', 'users/bob', 'usernames/bob_1', 'albums/a1/ratings/bob', 'albums/a2/ratings/bob', 'albums/a1']) assert.equal(await exists(path), true, path)
  // The name is free again, and running it twice does no harm.
  await deleteEverything(as('alice'), 'alice')
  assert.equal(await claimUsername(as('carol'), 'carol', 'alice_1'), null)
})

test('works for someone who only rated and never picked a name', async () => {
  await saveRating(as('dee'), 'a3', 'dee', 5)
  await deleteEverything(as('dee'), 'dee')
  assert.equal(await exists('albums/a3/ratings/dee'), false)
})

test('nobody can delete another account, half an account, or skip the wait', async () => {
  const both = (db, uid, name) => {
    const batch = writeBatch(db)
    batch.delete(doc(db, 'users', uid))
    batch.delete(doc(db, 'usernames', name))
    return batch.commit()
  }
  await assertFails(both(as('bob'), 'alice', 'alice_1'))
  await assertFails(both(env.unauthenticatedContext().firestore(), 'alice', 'alice_1'))
  await assertFails(deleteDoc(doc(as('alice'), 'users/alice')))
  await assertFails(deleteDoc(doc(as('alice'), 'usernames/alice_1')))
  await assertFails(both(as('alice'), 'alice', 'bob_1'))
  await seed((db) => updateDoc(doc(db, 'users/alice'), { lastPostAt: serverTimestamp() }))
  await assertFails(both(as('alice'), 'alice', 'alice_1'))
  assert.equal(await getUsername(as('alice'), 'alice'), 'Alice_1')
  await seed((db) => updateDoc(doc(db, 'users/alice'), { lastPostAt: new Date(Date.now() - 31_000) }))
  await assertSucceeds(both(as('alice'), 'alice', 'alice_1'))
})

test('the list of hidden albums has only IDs, and only I can change it', async () => {
  const hidden = (db) => doc(db, 'settings/hiddenAlbums')
  // Nobody rated this one, so there is nothing to remember.
  await updateAlbum(as(OWNER), 'a3', { ...input, isPrivate: true })
  assert.equal(await exists('settings/hiddenAlbums'), false)
  await updateAlbum(as(OWNER), 'a1', { ...input, isPrivate: true })
  const visitor = env.unauthenticatedContext().firestore()
  assert.deepEqual((await getDoc(hidden(visitor))).data(), { ids: ['a1'] })
  await assertFails(setDoc(hidden(as('alice')), { ids: [] }))
  await assertFails(setDoc(hidden(as(OWNER)), { ids: ['a1'], title: 'Goodies' }))
})

test('deleting an album deletes its ratings', async () => {
  await deleteAlbum(as(OWNER), 'a1')
  assert.equal(await exists('albums/a1/ratings/alice'), false)
  assert.equal(await exists('albums/a2/ratings/alice'), true)
})
