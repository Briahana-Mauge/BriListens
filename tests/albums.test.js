// Runs the app's own save functions against the emulator, under the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { addAlbum, deleteAlbum, getAlbum, listAlbums, updateAlbum } from '../src/albums.ts'

const rules = readFileSync('firestore.rules', 'utf8')
const OWNER = rules.match(/request\.auth\.uid in \['([^']+)'/)?.[1]
assert.ok(OWNER, 'firestore.rules has no owner ID')

const input = {
  title: 'Rumours', artist: 'Fleetwood Mac', edition: '', label: 'Warner', explicitness: 'na',
  year: 1977, genre: 'Rock', artworkUrl: '', myNotes: 'A classic', favorite: true,
  myRating: 5, itunesCollectionId: 123, spotifyAlbumId: undefined,
}

let env
const ownerDb = () => env.authenticatedContext(OWNER).firestore()
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
})
beforeEach(async () => env.clearFirestore())
after(async () => env?.cleanup())

test('add, edit and delete an album', async () => {
  const db = ownerDb()
  const id = await addAlbum(db, input)
  const added = (await getDoc(doc(db, 'albums', id))).data()
  assert.equal(added.title, 'Rumours')
  assert.equal(added.myRating, 5)
  assert.ok(added.addedAt, 'records when it was added')
  assert.ok(!('spotifyAlbumId' in added), 'leaves empty optional fields out')

  await updateAlbum(db, id, { ...input, title: 'Rumours (Deluxe)', myRating: undefined })
  const edited = (await getDoc(doc(db, 'albums', id))).data()
  assert.equal(edited.title, 'Rumours (Deluxe)')
  assert.ok(!('myRating' in edited), 'clearing the rating removes it')
  assert.deepEqual(edited.addedAt, added.addedAt)

  await deleteAlbum(db, id)
  assert.deepEqual(await listAlbums(db), [])
})

test('lists by artist, then year', async () => {
  const db = ownerDb()
  await addAlbum(db, { ...input, artist: 'Zed', year: 2000 })
  await addAlbum(db, { ...input, artist: 'Abba', year: 1980 })
  await addAlbum(db, { ...input, artist: 'Abba', year: 1975 })
  assert.deepEqual((await listAlbums(db)).map((a) => `${a.artist} ${a.year}`), ['Abba 1975', 'Abba 1980', 'Zed 2000'])
})

test('a visitor cannot add an album', async () => {
  await assertFails(addAlbum(env.authenticatedContext('someone').firestore(), input))
})

test('remembers the albums, and forgets them after a change', async () => {
  const mine = env.authenticatedContext(OWNER).firestore()
  const sneak = (title) => env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'albums/sneaky'), { title, artist: 'A', year: 2000 }))
  await sneak('Before')
  assert.equal((await listAlbums(mine))[0].title, 'Before')
  await sneak('After')
  // Still the kept one, here and on its own page, until someone asks for fresh ones.
  assert.equal((await listAlbums(mine))[0].title, 'Before')
  assert.equal((await getAlbum(mine, 'sneaky')).title, 'Before')
  assert.equal((await listAlbums(mine, { fresh: true }))[0].title, 'After')
  // Sorting one copy leaves the others alone, and my own changes show right away.
  ;(await listAlbums(mine)).pop()
  assert.equal((await listAlbums(mine)).length, 1)
  await deleteAlbum(mine, 'sneaky')
  assert.deepEqual(await listAlbums(mine), [])
})
