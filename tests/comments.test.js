// Runs the site's own comment functions against the emulator, under the real rules.
import { initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { doc, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { addComment, approveComment, commentProblem, countWaitingComments, editComment, getComments, getWaitingComments, removePerson } from '../src/comments.ts'
import { claimUsername, getUsername } from '../src/usernames.ts'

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
  await env.withSecurityRulesDisabled((context) => setDoc(doc(context.firestore(), 'albums/a1'), { title: 'Goodies' }))
})
const texts = (list) => list.map((comment) => comment.text)

test('from posting to approval, editing, and removing a person', async () => {
  await claimUsername(as('amy'), 'amy', 'Amy_L')
  await addComment(as('amy'), { albumId: 'a1', uid: 'amy', username: 'Amy_L', text: ' No skips! ', approved: false })
  assert.deepEqual(texts(await getComments(as('amy'), 'a1', 'amy')), ['No skips!'])
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), [])
  assert.equal(await countWaitingComments(as(OWNER)), 1)

  const [waiting] = await getWaitingComments(as(OWNER))
  await approveComment(as(OWNER), waiting.id)
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), ['No skips!'])
  assert.equal(await countWaitingComments(as(OWNER)), 0)

  await editComment(as('amy'), waiting.id, 'One skip', false)
  assert.deepEqual(texts(await getComments(anyone(), 'a1')), [])
  assert.deepEqual(texts(await getComments(as('amy'), 'a1', 'amy')), ['One skip'])

  await removePerson(as(OWNER), 'amy', 'Amy_L')
  assert.equal(await getUsername(as('amy'), 'amy'), null)
  assert.deepEqual(await getWaitingComments(as(OWNER)), [])
  assert.equal(await claimUsername(as('bob'), 'bob', 'amy_l'), null)
})

test('explains what is wrong with a comment', () => {
  assert.match(commentProblem('  '), /Write something/)
  assert.match(commentProblem('a'.repeat(1001)), /1000/)
  assert.match(commentProblem('see spam.com'), /Links/)
  assert.equal(commentProblem('F.A.M.E. is a classic'), null)
})
