// Runs the app's own save functions against the emulator, under the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { addAlbum, checkOwnerWith, countAlbums, deleteAlbum, getAlbum, listAlbums, updateAlbum } from '../src/albums.ts'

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

test('a private album is only for me, and can go public and back', async () => {
  checkOwnerWith(async () => true)
  const mine = ownerDb()
  const visitor = env.unauthenticatedContext().firestore()
  const id = await addAlbum(mine, { ...input, isPrivate: true })
  assert.equal((await listAlbums(mine))[0].isPrivate, true)
  assert.equal(await countAlbums(mine), 1)
  const saved = (await getDoc(doc(mine, 'privateAlbums', id))).data()
  assert.ok(!('isPrivate' in saved))
  // Even if the site thought a visitor was me, the rules would still say no.
  assert.deepEqual(await listAlbums(visitor), [])
  assert.equal(await getAlbum(visitor, id), null)
  assert.equal(await countAlbums(visitor), 0)

  await updateAlbum(mine, id, { ...input, title: 'Tusk', myRating: undefined, isPrivate: false }, { isPrivate: true })
  const shown = await getAlbum(visitor, id)
  assert.equal(shown.title, 'Tusk')
  assert.ok(!('myRating' in shown) && !('isPrivate' in shown))
  assert.deepEqual(shown.addedAt, saved.addedAt)
  assert.equal((await listAlbums(mine)).length, 1)

  await updateAlbum(mine, id, { ...input, isPrivate: true })
  assert.equal(await getAlbum(visitor, id), null)
  assert.equal((await getAlbum(mine, id)).isPrivate, true)
  await updateAlbum(mine, id, { ...input, title: 'Mirage', isPrivate: true }, { isPrivate: true })
  assert.equal((await listAlbums(mine))[0].title, 'Mirage')
  await deleteAlbum(mine, id, { isPrivate: true })
  assert.deepEqual(await listAlbums(mine), [])
  checkOwnerWith(async () => false)
})

test('notes to myself never touch the public album', async () => {
  checkOwnerWith(async () => true)
  const mine = ownerDb()
  const visitor = env.unauthenticatedContext().firestore()
  const id = await addAlbum(mine, { ...input, ownNote: ' burned copy ' })
  const note = async () => (await getDoc(doc(mine, 'privateNotes', id))).data()?.text
  assert.equal((await listAlbums(mine))[0].ownNote, 'burned copy')
  assert.ok(!JSON.stringify((await getDoc(doc(visitor, 'albums', id))).data()).includes('burned'))
  assert.ok(!JSON.stringify(await listAlbums(visitor)).includes('burned'))
  await assertFails(getDoc(doc(visitor, 'privateNotes', id)))

  // Saving something else leaves it alone, even if it never loaded.
  await updateAlbum(mine, id, { ...input, title: 'Tusk', ownNote: '' }, {})
  assert.equal(await note(), 'burned copy')
  // It follows the album when that goes private, and can be changed at the same time.
  await updateAlbum(mine, id, { ...input, isPrivate: true, ownNote: 'found the original' }, { ownNote: 'burned copy' })
  assert.equal((await listAlbums(mine))[0].ownNote, 'found the original')
  assert.ok(!('ownNote' in (await getDoc(doc(mine, 'privateAlbums', id))).data()))
  await updateAlbum(mine, id, { ...input, isPrivate: true, ownNote: '' }, { isPrivate: true, ownNote: 'found the original' })
  assert.equal(await note(), undefined)
  await updateAlbum(mine, id, { ...input, isPrivate: true, ownNote: 'again' }, { isPrivate: true })
  await deleteAlbum(mine, id, { isPrivate: true, ownNote: 'again' })
  assert.equal(await note(), undefined)
  checkOwnerWith(async () => false)
})
