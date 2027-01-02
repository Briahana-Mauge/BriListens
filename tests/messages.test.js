import assert from 'node:assert/strict'
import { test } from 'node:test'
import { messageFields, messageProblem } from '../src/messages.ts'
import { findOwned } from '../src/owned.ts'

const message = { topic: 'An idea', message: ' Longest title? ', email: ' a@b.com ', trap: '' }

test('says what is wrong with a message', () => {
  assert.equal(messageProblem(message), null)
  assert.equal(messageProblem({ ...message, email: '' }), null)
  assert.ok(messageProblem({ ...message, message: '  ' }))
  assert.ok(messageProblem({ ...message, message: 'x'.repeat(2001) }))
  assert.ok(messageProblem({ ...message, email: 'bri' }))
})

test('sends the names Formspree knows', () => {
  assert.deepEqual(messageFields(message), { subject: 'BriListens: An idea', topic: 'An idea', message: 'Longest title?', email: 'a@b.com', _gotcha: '' })
  assert.ok(!('email' in messageFields({ ...message, email: ' ' })))
})

test('a CD needs an album, but not a reason', () => {
  const cd = { ...message, topic: 'A CD', message: '', album: { title: 'Aaliyah ', artist: 'Aaliyah', itunesCollectionId: 5 } }
  assert.equal(messageProblem(cd), null)
  assert.ok(messageProblem({ ...cd, album: null }))
  assert.ok(messageProblem({ ...cd, album: { title: 'Aaliyah', artist: '' } }))
  const fields = messageFields(cd)
  assert.equal(fields.subject, 'BriListens: Add Aaliyah by Aaliyah')
  assert.equal(fields.listen, 'https://music.apple.com/us/album/5')
  assert.ok(!('message' in fields))
})

test('finds a CD I already have', () => {
  const ownedId = findOwned([{ id: 'a1', title: 'Goodies', artist: 'Ciara', itunesCollectionId: 7 }])
  assert.equal(ownedId({ title: 'goodies (Deluxe)', artist: 'ciara' }), 'a1')
  assert.equal(ownedId({ title: 'x', artist: 'y', itunesCollectionId: 7 }), 'a1')
  assert.equal(ownedId({ title: 'Aaliyah', artist: 'Aaliyah' }), undefined)
})
