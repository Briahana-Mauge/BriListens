import assert from 'node:assert/strict'
import { test } from 'node:test'
import { mustAsk } from '../src/askFirst.ts'

test('asks people in the UK and Europe, or when the time zone is hidden', () => {
  for (const zone of ['Europe/London', 'Europe/Paris', 'Atlantic/Canary', 'Asia/Nicosia', 'UTC', 'Etc/UTC', undefined]) assert.ok(mustAsk(zone), zone)
})

test('asks nobody else', () => {
  for (const zone of ['America/New_York', 'America/Los_Angeles', 'Africa/Lagos', 'Asia/Tokyo', 'Australia/Sydney']) assert.ok(!mustAsk(zone), zone)
})
