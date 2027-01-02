import { assertFails, assertSucceeds, initializeTestEnvironment } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc } from 'firebase/firestore'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { getLayouts, saveLayouts } from '../src/layouts.ts'
import { boxNames, defaultBoxes, fillRows, moveBox, nameProblem, newName, readBoxes, starts, writeBoxes } from '../src/statsLayout.ts'

let env
const as = (uid) => env.authenticatedContext(uid).firestore()
before(async () => {
  env = await initializeTestEnvironment({ projectId: 'demo-brilistens', firestore: { rules: readFileSync('firestore.rules', 'utf8') } })
})
after(async () => env?.cleanup())
beforeEach(() => env.clearFirestore())
const mine = (name = 'Artists & vibes') => ({ name, color: 'Plum', boxes: writeBoxes(defaultBoxes) })

test('saves layouts and which one was used last', async () => {
  assert.deepEqual(await getLayouts(as('alice'), 'alice'), { layouts: [], showing: -1 })
  const saved = { layouts: [mine(), mine('Numbers')], showing: 1 }
  await saveLayouts(as('alice'), 'alice', saved)
  assert.deepEqual(await getLayouts(as('alice'), 'alice'), saved)
  await saveLayouts(as('alice'), 'alice', { layouts: [], showing: -1 })
  assert.deepEqual((await getLayouts(as('alice'), 'alice')).layouts, [])
})

test('nobody else can see or change them', async () => {
  await saveLayouts(as('alice'), 'alice', { layouts: [mine()], showing: 0 })
  for (const db of [as('bob'), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(doc(db, 'layouts/alice')))
    await assertFails(getDocs(collection(db, 'layouts')))
    await assertFails(saveLayouts(db, 'alice', { layouts: [], showing: -1 }))
  }
})

test('the rules keep layouts small', async () => {
  const save = (data) => setDoc(doc(as('alice'), 'layouts/alice'), data)
  await assertSucceeds(save({ layouts: [mine()], showing: 0 }))
  await assertFails(save({ layouts: [mine('1'), mine('2'), mine('3')], showing: 0 }))
  await assertFails(save({ layouts: [mine()], showing: 1 }))
  await assertFails(save({ layouts: [mine()], showing: -2 }))
  await assertFails(save({ layouts: [mine()], showing: 0, more: 'x' }))
  for (const bad of [{ name: '' }, { name: 'x'.repeat(31) }, { name: 5 }, { color: 'x'.repeat(21) }, { boxes: 'albums:1' }, { boxes: ['x'.repeat(700)] }, { boxes: Array(31).fill('a') }, { more: 'x' }]) {
    await assertFails(save({ layouts: [{ ...mine(), ...bad }], showing: 0 }))
    await assertFails(save({ layouts: [mine(), { ...mine('2'), ...bad }], showing: 0 }))
  }
})

test('every starting layout is real, and the default one has every box', () => {
  assert.deepEqual(defaultBoxes.map(({ id }) => id).sort(), Object.keys(boxNames).sort())
  for (const { boxes } of starts) assert.equal(new Set(boxes.map(({ id }) => id)).size, boxes.length)
  assert.ok(writeBoxes(defaultBoxes).join(',').length < 600)
})

test('skips boxes it does not know, repeats, and odd sizes', () => {
  assert.deepEqual(readBoxes(['artists:4', 'gone:1', 'artists:1', 'labels:3', 'genres:2', 'toString:1']), [
    { id: 'artists', width: 4 },
    { id: 'genres', width: 2 },
  ])
})

test('fills every row', () => {
  assert.deepEqual(fillRows([1, 1, 1, 1, 2, 2, 4]), [1, 1, 1, 1, 2, 2, 4])
  assert.deepEqual(fillRows([1]), [4])
  assert.deepEqual(fillRows([1, 1]), [2, 2])
  assert.deepEqual(fillRows([1, 2, 4]), [1, 3, 4])
  assert.deepEqual(fillRows([2, 4, 1, 1, 1]), [4, 4, 1, 1, 2])
  assert.deepEqual(fillRows([]), [])
})

test('moves a box', () => {
  const ids = (boxes) => boxes.map(({ id }) => id)
  const three = defaultBoxes.slice(0, 3)
  assert.deepEqual(ids(moveBox(three, 2, 0)), ['debuts', 'albums', 'years'])
  assert.deepEqual(ids(moveBox(three, 0, 1)), ['years', 'albums', 'debuts'])
})

test('names', () => {
  const layouts = [mine('My layout'), mine('Numbers')]
  assert.equal(nameProblem('  ', layouts, -1), 'Give your layout a name.')
  assert.ok(nameProblem('default LAYOUT', layouts, -1))
  assert.ok(nameProblem(' numbers ', layouts, 0))
  assert.equal(nameProblem('Numbers', layouts, 1), null)
  assert.equal(newName([]), 'My layout')
  assert.equal(newName(layouts), 'My layout 2')
})
