import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc, Timestamp } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, test } from 'node:test'
import { makeBackup } from '../src/backup.ts'

const rules = readFileSync('firestore.rules', 'utf8')
const OWNER = rules.match(/request\.auth\.uid in \['([^']+)'/)?.[1]
let env
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules } })
  await env.clearFirestore()
})
after(async () => env?.cleanup())

test('copies everything, and only for me', async () => {
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, 'albums/a1'), { title: 'Goodies', addedAt: Timestamp.fromMillis(5000), trackNumbers: { 12: 3 } })
    await setDoc(doc(db, 'privateAlbums/p1'), { title: 'Secret' })
    await setDoc(doc(db, 'comments/c1'), { text: 'Hi', approved: false })
    await setDoc(doc(db, 'settings/related'), { pairs: [{ one: 'Brandy', two: 'Monica', why: 'A song' }] })
    await setDoc(doc(db, 'users/amy'), { username: 'amy_1' })
  })
  const saved = JSON.parse(JSON.stringify(await makeBackup(env.authenticatedContext(OWNER).firestore())))
  assert.equal(saved.albums.a1.title, 'Goodies')
  assert.equal(saved.albums.a1.addedAt.seconds, 5)
  assert.deepEqual(saved.albums.a1.trackNumbers, { 12: 3 })
  assert.equal(saved.privateAlbums.p1.title, 'Secret')
  assert.equal(saved.comments.c1.text, 'Hi')
  assert.equal(saved.users.amy.username, 'amy_1')
  assert.equal(saved.settings.related.pairs[0].two, 'Monica')
  await assert.rejects(makeBackup(env.authenticatedContext('amy').firestore()))
})
