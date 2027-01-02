import assert from 'node:assert/strict'
import { test } from 'node:test'
import { countByDay, lastDays, pageName, readReports, sourceName } from '../src/visitors.ts'

const row = (name, count) => ({ dimensionValues: [{ value: name }], metricValues: [{ value: String(count) }] })
const now = new Date('2027-01-02T03:00:00Z')

test('lists the last days, in the right time zone', () => {
  assert.deepEqual(lastDays(3, now, 'America/New_York'), ['2026-12-30', '2026-12-31', '2027-01-01'])
  assert.equal(lastDays(3, now, 'UTC').at(-1), '2027-01-02')
  // The clocks change on this day, which must not skip or repeat one.
  assert.deepEqual(lastDays(3, new Date('2027-03-15T16:00:00Z'), 'America/New_York'), ['2027-03-13', '2027-03-14', '2027-03-15'])
})

test('counts usernames by day', () => {
  const days = countByDay([new Date(2027, 0, 1, 9), new Date(2027, 0, 1, 22), new Date(2026, 5, 1)], ['2026-12-31', '2027-01-01'])
  assert.deepEqual(days.map(({ count }) => count), [0, 2])
})

test('names where people came from', () => {
  assert.equal(sourceName('l.instagram.com'), 'Instagram')
  assert.equal(sourceName('lnkd.in'), 'LinkedIn')
  assert.equal(sourceName('t.co'), 'Twitter')
  assert.equal(sourceName('(direct)'), 'Direct or unknown')
  assert.equal(sourceName('someblog.com'), 'someblog.com')
})

test('names pages', () => {
  assert.equal(pageName('/'), 'Collection')
  assert.equal(pageName('/stats/'), 'Stats')
  assert.equal(pageName('/nowhere'), '/nowhere')
})

test('reads what Google sends back', () => {
  const two = (type, name, count) => ({ dimensionValues: [{ value: type }, { value: name }], metricValues: [{ value: String(count) }] })
  const visits = readReports(
    [
      { rows: [row('20270101', 4), row('20261230', 2)], metadata: { timeZone: 'America/New_York' } },
      { rows: [{ metricValues: [{ value: '5' }] }] },
      { rows: [row('m.facebook.com', 2), row('linkedin.com', 3), row('l.facebook.com', 2)] },
      { rows: [row('/', 9), row('/album/abc', 3), row('/album/gone', 1)] },
      { rows: [two('(not set)', '(not set)', 50), two('song', 'Goodies, Ciara', 6), two('missing', 'aaliyah', 2), two('surprise', 'Headphones', 3)] },
      { rows: [row('United States', 4)] },
      { rows: [row('mobile', 3), row('desktop', 1)] },
      { rows: [row('new', 3), row('returning', 1)] },
    ],
    (id) => ({ abc: 'Goodies' })[id],
    now,
  )
  assert.equal(visits.days.length, 30)
  assert.deepEqual(visits.days.slice(-3).map(({ count }) => count), [2, 0, 4])
  assert.equal(visits.thisWeek, 5)
  assert.deepEqual(visits.sources, [{ name: 'Facebook', count: 4 }, { name: 'LinkedIn', count: 3 }])
  assert.deepEqual(visits.pages, [{ name: 'Collection', count: 9 }])
  assert.deepEqual(visits.albums, [{ name: 'Goodies', count: 3 }, { name: 'Deleted albums', count: 1 }])
  assert.deepEqual(visits.songs, [{ name: 'Goodies, Ciara', count: 6 }])
  assert.deepEqual(visits.missing, [{ name: 'aaliyah', count: 2 }])
  assert.equal(visits.surprises, 3)
  assert.equal(visits.devices[0].name, 'Mobile')
  assert.equal(visits.returning[1].name, 'Returning')
})

test('copes with no visitors at all', () => {
  const visits = readReports([{}, {}, {}, {}, {}, {}, {}, {}], () => undefined, now)
  assert.equal(visits.thisWeek, 0)
  assert.ok(visits.days.every(({ count }) => count === 0))
})
