import type { Firestore } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { listAlbums } from '../albums.ts'
import { propertyId } from '../analytics.ts'
import { analyticsToken, connectAnalytics, forgetAnalytics, isOwnerUid } from '../auth.ts'
import { countByDay, daysShown, getVisits, lastDays, usernameDates, type Day, type Named, type Visits } from '../visitors.ts'
import Panel from './Panel.tsx'
import bar from './SilverBar.module.css'
import styles from './VisitorNumbers.module.css'

const shortDate = (date: string) =>
  new Date(date).toLocaleDateString('en-US', { month: 'short', day: 'numeric', timeZone: 'UTC' })

function Chart({ days, one, many }: { days: Day[]; one: string; many: string }) {
  const most = Math.max(...days.map(({ count }) => count))
  // Whole numbers for the lines, three or four of them.
  const step = [1, 2, 5].flatMap((size) => [1, 10, 100, 1000, 10000].map((ten) => size * ten)).sort((a, b) => a - b).find((size) => size * 4 >= most) ?? 50000
  const top = Math.max(Math.ceil(most / step), 1) * step
  const words = (count: number) => `${count} ${count === 1 ? one : many}`
  return (
    <>
      <div className={styles.plot} aria-hidden="true">
        {Array.from({ length: top / step }, (_, index) => (
          <span key={index} className={styles.line} style={{ bottom: `${(((index + 1) * step) / top) * 100}%` }}>
            <b>{((index + 1) * step).toLocaleString()}</b>
          </span>
        ))}
        {days.map(({ date, count }) => (
          <span key={date} className={styles.day} data-words={`${shortDate(date)}: ${words(count)}`}>
            <i style={{ height: `${(count / top) * 100}%` }} />
          </span>
        ))}
      </div>
      <p className={styles.dates} aria-hidden="true">
        <span>{shortDate(days[0].date)}</span>
        <span>Today</span>
      </p>
      <details className={styles.list}>
        <summary>Show as a list</summary>
        <ul>
          {days.toReversed().map(({ date, count }) => (
            <li key={date}>
              {shortDate(date)}: {words(count)}
            </li>
          ))}
        </ul>
      </details>
    </>
  )
}

function Bars({ rows }: { rows: Named[] }) {
  if (!rows.length) return <p className={styles.small}>Nothing yet.</p>
  return (
    <ul className={styles.rows}>
      {rows.map(({ name, count }) => (
        <li key={name}>
          <span>{name}</span>
          <span aria-hidden="true">
            <i style={{ width: `${(count / rows[0].count) * 100}%` }} />
          </span>
          <b>{count.toLocaleString()}</b>
        </li>
      ))}
    </ul>
  )
}

function Tile({ number, children }: { number: number | undefined; children: string }) {
  return (
    <p className={styles.tile}>
      <strong>{number === undefined ? '–' : number.toLocaleString()}</strong> {children}
    </p>
  )
}

const panels = ({ sources, pages, albums, songs, missing, countries, devices, returning }: Visits) => [
  { title: 'Where they came from', about: 'Visitors', rows: sources },
  { title: 'Most visited pages', about: 'Times opened', rows: pages },
  { title: 'Most opened albums', about: 'Times opened', rows: albums },
  { title: 'Most played songs', about: "Times picked, without songs that played by themselves", rows: songs },
  { title: "Searched for, but you don't have it", about: 'Times searched', rows: missing },
  { title: 'Countries', about: 'Visitors', rows: countries },
  { title: 'Devices', about: 'Visitors', rows: devices },
  { title: 'New or returning', about: 'Visitors', rows: returning },
]

async function loadVisits(db: Firestore, token: string) {
  const titles = new Map((await listAlbums(db)).map(({ id, title }) => [id, title]))
  return getVisits(propertyId, token, (id) => titles.get(id))
}

function problem(caught: unknown) {
  console.error(caught)
  // So the button asks Google again instead of using the one that failed.
  forgetAnalytics()
  return caught instanceof TypeError ? 'Could not reach Google Analytics. Try again.' : (caught as Error).message
}

// How many people visit, from Google Analytics, and how many pick a username, from the site itself.
export default function VisitorNumbers({ db }: { db: Firestore }) {
  const [picked, setPicked] = useState<Date[] | null>(null)
  const [visits, setVisits] = useState<Visits | null>(null)
  const [length, setLength] = useState(daysShown)
  const [loading, setLoading] = useState(() => analyticsToken() !== null)
  const [error, setError] = useState('')

  useEffect(() => {
    usernameDates(db, isOwnerUid).then(setPicked, (caught) => {
      console.error(caught)
      setError('The usernames did not load. Reload to try again.')
    })
    // Already connected, when I come back from another tab.
    const token = analyticsToken()
    if (!token) return
    loadVisits(db, token)
      .then(setVisits, (caught) => setError(problem(caught)))
      .finally(() => setLoading(false))
  }, [db])

  async function connect() {
    setError('')
    try {
      await connectAnalytics()
    } catch (caught) {
      const { code } = caught as { code?: string }
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      console.error(caught)
      setError(
        code === 'auth/user-mismatch'
          ? 'Pick the same Google account you are signed in with here.'
          : 'Could not connect to Google. Try again.',
      )
      return
    }
    const token = analyticsToken()
    if (!token) return
    setLoading(true)
    try {
      setVisits(await loadVisits(db, token))
    } catch (caught) {
      setError(problem(caught))
    }
    setLoading(false)
  }

  const usernames = picked && countByDay(picked, lastDays(daysShown))

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {!visits && (
        <Panel title="Visitors">
          <p className={styles.connect}>
            {propertyId
              ? 'Connect your Google account to see your visitors. It lasts an hour, then asks again.'
              : 'Add the property ID from Google Analytics to src/analytics.ts to see your visitors.'}
          </p>
          {propertyId && (
            <button type="button" disabled={loading} onClick={connect}>
              {loading ? 'Loading...' : 'Connect Google Analytics'}
            </button>
          )}
        </Panel>
      )}
      <div className={styles.tiles}>
        {visits && (
          <>
            <Tile number={visits.days.at(-1)?.count}>visitors today</Tile>
            <Tile number={visits.thisWeek}>visitors in the last 7 days</Tile>
            <Tile number={visits.surprises}>times someone found the headphones</Tile>
          </>
        )}
        <Tile number={usernames?.at(-1)?.count}>new usernames today</Tile>
        <Tile number={picked?.length}>usernames in all</Tile>
      </div>
      <div className={`${bar.bar} ${styles.lengths}`} role="group" aria-label="Days on the charts">
        {[7, 14, daysShown].map((days) => (
          <button key={days} type="button" aria-pressed={length === days} onClick={() => setLength(days)}>
            {days} days
          </button>
        ))}
      </div>
      {visits && (
        <Panel title="Daily visitors">
          <p className={styles.small}>
            Different people each day. Google can take a day or two to finish counting.
          </p>
          <Chart days={visits.days.slice(-length)} one="visitor" many="visitors" />
        </Panel>
      )}
      <Panel title="New usernames">
        <p className={styles.small}>People who picked a username each day. Yours and deleted accounts aren't counted.</p>
        {usernames ? <Chart days={usernames.slice(-length)} one="username" many="usernames" /> : !error && <p role="status">Loading...</p>}
      </Panel>
      {visits && <h3 className={styles.heading}>The last {daysShown} days</h3>}
      {visits && (
        <div className={styles.two}>
          {panels(visits).map(({ title, about, rows }) => (
            <Panel key={title} title={title}>
              <p className={styles.small}>{about}</p>
              <Bars rows={rows} />
            </Panel>
          ))}
        </div>
      )}
    </>
  )
}
