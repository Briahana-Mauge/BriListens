import assert from 'node:assert/strict'
import { test } from 'node:test'
import { messageFields, messageProblem } from '../src/messages.ts'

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
