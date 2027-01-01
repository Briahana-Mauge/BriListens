import assert from 'node:assert/strict'
import { test } from 'node:test'
import { lastAlbumName } from '../src/albums.ts'
import { biggestGaps, collectionStats, topWithTies } from '../src/stats.ts'

const album = (title, artist, year, more = {}) => ({ id: title, title, artist, year, label: 'Jive', genre: 'Pop', explicitness: 'na', ...more })
const at = (time) => ({ toMillis: () => time })

test('works out the numbers', () => {
  const stats = collectionStats([
    album('A', 'Brandy', 1998, { albumNumber: 1, isOnlyAlbum: true, addedAt: at(5), favoriteSongs: ['1', '2'], explicitness: 'clean' }),
    album('B', 'Brandy', 2002, { label: 'Jive, Epic', addedAt: at(9) }),
    album('C', 'Chris Brown & Tyga', 2009, { filterArtists: ['Chris Brown', 'Tyga'], explicitness: 'explicit' }),
    album('D', 'Various Artists', 1998, { releaseDate: '1998-01-01' }),
    album('E', 'Brandy', 1998, { releaseDate: '1998-06-09' }),
  ])
  assert.deepEqual([stats.firstYear, stats.lastYear, stats.debuts, stats.crownedSongs, stats.clean, stats.explicit], [1998, 2009, 1, 2, 4, 1])
  assert.deepEqual(stats.decades, [{ name: '1990s', count: 3 }, { name: '2000s', count: 2 }])
  assert.equal(stats.topDecade.name, '1990s')
  assert.deepEqual(stats.artists, [{ name: 'Brandy', count: 3 }, { name: 'Chris Brown', count: 1 }, { name: 'Tyga', count: 1 }])
  assert.deepEqual(stats.labels, [{ name: 'Jive', count: 5 }, { name: 'Epic', count: 1 }])
  assert.equal(stats.newest.title, 'B')
  assert.equal(stats.oldest.title, 'A')
  assert.equal(stats.latest.title, 'C')
  assert.equal(stats.furthest.title, 'A')
  assert.deepEqual(stats.oneAndDone.map(({ title }) => title), ['A'])
  assert.deepEqual(stats.genres, [{ name: 'Pop', count: 5 }])
})

test('keeps everyone who is tied, unless the tie is very long', () => {
  const counts = [9, 4, 4, 4, 1, 1, 1, 1, 1, 1].map((count, i) => ({ name: String(i), count }))
  assert.equal(topWithTies(counts, 2).length, 4)
  assert.equal(topWithTies(counts, 5, 6).length, 4)
  assert.equal(topWithTies(counts, 50).length, 10)
})

test('finds the biggest disagreements', () => {
  const gaps = biggestGaps([{ album: 'same', bri: 4, visitors: 4 }, { album: 'small', bri: 4, visitors: 3.5 }, { album: 'big', bri: 1, visitors: 5 }])
  assert.deepEqual(gaps.map((gap) => gap.album), ['big', 'small'])
})

test('says when there are no more albums', () => {
  assert.equal(lastAlbumName({ isOnlyAlbum: true }), 'Only album')
  assert.equal(lastAlbumName({ isFinalAlbum: true }), 'Final album')
  assert.equal(lastAlbumName({}), undefined)
})
