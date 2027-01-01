import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isSamePair, neighbors, relatedArtists } from '../src/related.ts'

const album = (title, artist, more = {}) => ({ id: title, title, artist, ...more })
const goodies = album('Goodies', 'Ciara')
const bday = album("B'Day", 'Beyoncé')
const survivor = album('Survivor', "Destiny's Child")
const fan = album('Fan of a Fan', 'Chris Brown & Tyga', { filterArtists: ['Chris Brown', 'Tyga'] })
const fame = album('F.A.M.E.', 'Chris Brown')
const albums = [goodies, bday, survivor, fan, fame]
const pairs = [
  { one: 'Beyonce', two: 'Destinys Child', why: 'A member' },
  { one: 'Ciara', two: 'Nobody I Own', why: 'Hidden' },
]
const names = (one) => relatedArtists(one, albums, pairs).map(({ name }) => name)

test('a pair works both ways, whatever the accents', () => {
  assert.deepEqual(names(bday), ["Destiny's Child"])
  assert.deepEqual(names(survivor), ['Beyoncé'])
})
test('artists I have no CDs by are left out', () => assert.deepEqual(names(goodies), []))
test('joint albums link their artists by themselves', () => assert.deepEqual(names(fame), ['Tyga']))
test('the same pair counts once, in either order', () => {
  assert.ok(isSamePair(pairs[0], { one: "Destiny's Child", two: 'Beyoncé', why: 'x' }))
  assert.ok(!isSamePair(pairs[0], pairs[1]))
})
test('the first and last CDs meet', () => {
  assert.deepEqual(neighbors('Goodies', albums), [fame, bday])
  assert.equal(neighbors('nope', albums), null)
})
