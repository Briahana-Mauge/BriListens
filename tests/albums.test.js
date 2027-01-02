// Runs the app's own save functions against the emulator, under the real rules.
import { assertFails, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, deleteDoc, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { setAverages } from '../src/albumCopy.ts'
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

test('visitors get every album from one document, and it follows every change', async () => {
  checkOwnerWith(async () => true)
  const mine = ownerDb()
  const visit = () => env.unauthenticatedContext().firestore()
  const copy = async () => JSON.parse((await getDoc(doc(visit(), 'catalogue/all'))).data()?.json ?? 'null')
  const titles = async () => (await copy()).map(({ title }) => title).sort()
  const first = await addAlbum(mine, { ...input, trackNumbers: { 12: 3 }, filterArtists: ['A', 'B'] })
  assert.equal(await copy(), null)
  // Visitors still see everything before there is a copy, and Admin makes it.
  assert.equal((await listAlbums(visit())).length, 1)
  await listAlbums(mine, { fresh: true })
  assert.deepEqual(await titles(), ['Rumours'])

  const second = await addAlbum(mine, { ...input, title: 'Tusk', ownNote: 'burned' })
  await addAlbum(mine, { ...input, title: 'Secret', isPrivate: true })
  await updateAlbum(mine, first, { ...input, title: 'Rumours 2', myRating: undefined, trackNumbers: { 12: 3 } })
  assert.deepEqual(await titles(), ['Rumours 2', 'Tusk'])
  assert.ok(!/burned|Secret|ownNote|isPrivate/.test(JSON.stringify(await copy())))

  // The same as reading the real ones, dates included.
  const real = (await getDoc(doc(mine, 'albums', first))).data()
  const shown = (await listAlbums(visit())).find(({ id }) => id === first)
  assert.deepEqual({ ...shown, addedAt: shown.addedAt.toMillis() }, { ...real, addedAt: real.addedAt.toMillis(), id: first })
  assert.ok(!('myRating' in shown))

  // Hidden and deleted ones are gone right away.
  await updateAlbum(mine, second, { ...input, title: 'Tusk', isPrivate: true, ownNote: 'burned' }, { ownNote: 'burned' })
  assert.deepEqual(await titles(), ['Rumours 2'])
  await updateAlbum(mine, second, { ...input, title: 'Tusk' }, { isPrivate: true, ownNote: 'burned' })
  assert.deepEqual(await titles(), ['Rumours 2', 'Tusk'])
  await deleteAlbum(mine, second)
  assert.deepEqual(await titles(), ['Rumours 2'])

  // A change made in the Firebase console is fixed the next time I open Admin.
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'albums/console'), { title: 'By hand', artist: 'Z', year: 2000, label: '', genre: '' }))
  assert.equal((await listAlbums(visit())).length, 1)
  await listAlbums(mine, { fresh: true })
  assert.deepEqual(await titles(), ['By hand', 'Rumours 2'])
  checkOwnerWith(async () => false)
})

test('the copy only needs one read', async () => {
  const mine = ownerDb()
  checkOwnerWith(async () => true)
  await addAlbum(mine, input)
  await listAlbums(mine, { fresh: true })
  checkOwnerWith(async () => false)
  // With the real albums gone, only the copy can answer.
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    for (const { ref } of (await getDocs(collection(db, 'albums'))).docs) await deleteDoc(ref)
  })
  assert.equal((await listAlbums(env.unauthenticatedContext().firestore()))[0].title, 'Rumours')
})

test('a CD that does not play is only for me to know', async () => {
  checkOwnerWith(async () => true)
  const mine = ownerDb()
  const visitor = env.unauthenticatedContext().firestore()
  const id = await addAlbum(mine, { ...input, doesNotPlay: true })
  await listAlbums(mine, { fresh: true })
  const mineNow = async () => (await listAlbums(mine))[0]
  const note = async () => (await getDoc(doc(mine, 'privateNotes', id))).data()
  assert.equal((await mineNow()).doesNotPlay, true)
  for (const path of ['albums/' + id, 'catalogue/all']) assert.ok(!JSON.stringify((await getDoc(doc(visitor, path))).data()).includes('doesNotPlay'), path)
  assert.ok(!('doesNotPlay' in (await listAlbums(visitor))[0]))
  // The note and the checkbox share a document, and neither erases the other.
  await updateAlbum(mine, id, { ...input, doesNotPlay: true, ownNote: 'scratched' }, { doesNotPlay: true })
  assert.deepEqual(await note(), { text: 'scratched', doesNotPlay: true })
  await updateAlbum(mine, id, { ...input, ownNote: 'scratched' }, { doesNotPlay: true, ownNote: 'scratched' })
  assert.deepEqual(await note(), { text: 'scratched' })
  await updateAlbum(mine, id, { ...input, doesNotPlay: true }, { ownNote: 'scratched' })
  assert.deepEqual(await note(), { doesNotPlay: true })
  await deleteAlbum(mine, id, { doesNotPlay: true })
  assert.equal(await note(), undefined)
  checkOwnerWith(async () => false)
})

test('visitor averages stay in the copy, and never in the album', async () => {
  const mine = ownerDb()
  checkOwnerWith(async () => true)
  const id = await addAlbum(mine, input)
  await listAlbums(mine, { fresh: true })
  await setAverages(mine, async () => 3.5)
  const seen = async () => (await listAlbums(env.unauthenticatedContext().firestore())).find((album) => album.id === id).visitorAverage
  assert.equal(await seen(), 3.5)
  // Editing the album, and checking the copy, both keep it.
  await updateAlbum(mine, id, { ...input, myRating: 2 })
  assert.equal(await seen(), 3.5)
  await listAlbums(mine, { fresh: true })
  assert.equal(await seen(), 3.5)
  assert.ok(!('visitorAverage' in (await getDoc(doc(mine, 'albums', id))).data()))
  await setAverages(mine, async () => null)
  assert.equal(await seen(), undefined)
  checkOwnerWith(async () => false)
})
