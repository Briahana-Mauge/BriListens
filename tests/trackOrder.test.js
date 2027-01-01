import assert from 'node:assert/strict'
import { test } from 'node:test'
import { orderSongs, readExtraSong } from '../src/trackOrder.ts'

const track = (trackId, trackName) => ({ trackId, trackName, discNumber: 1, trackNumber: trackId })
const link = 'https://music.apple.com/us/album/will-work-for-love/281698028?i=281698408'

test('a song hidden inside another keeps its own preview', () => {
  const songs = orderSongs([track(1, 'Lifetime'), track(2, 'Here I Stand')], { extraTracks: [`2+. Will Work for Love ${link}`, '9+. No Such Track'] })
  assert.deepEqual(songs.map(({ number, title }) => [number, title]), [[1, 'Lifetime'], [2, 'Here I Stand']])
  assert.deepEqual(songs[0].hiddenInside, [])
  assert.deepEqual(songs[1].hiddenInside, [
    { key: 'extra-0', title: 'Will Work for Love', previewId: 281698408 },
    { key: 'extra-1', title: 'No Such Track', previewId: undefined },
  ])
})

test('reads every way to type a song', () => {
  const read = (line) => { const { title, wanted, disc, isInside, isMention } = readExtraSong(line); return [title, wanted, disc, isInside, isMention] }
  assert.deepEqual(read('16. Rock With You'), ['Rock With You', 16, 1, false, false])
  assert.deepEqual(read('2-1. Pop (Remix)'), ['Pop (Remix)', 1, 2, false, false])
  assert.deepEqual(read('12+. Be Like That'), ['Be Like That', 12, 1, true, false])
  assert.deepEqual(read('* Girlfriend (Remix)'), ['Girlfriend (Remix)', undefined, undefined, false, true])
  assert.deepEqual(read('99 Problems'), ['99 Problems', undefined, undefined, false, false])
})
