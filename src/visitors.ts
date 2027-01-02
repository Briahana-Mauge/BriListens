import { collection, getDocs, type Firestore, type Timestamp } from 'firebase/firestore'

// The numbers on the Visitors tab in Admin. Only I can load them.

export interface Day {
  // Such as 2027-01-31.
  date: string
  count: number
}

export interface Named {
  name: string
  count: number
}

export interface Visits {
  days: Day[]
  thisWeek: number
  sources: Named[]
  pages: Named[]
  albums: Named[]
  songs: Named[]
  // Searches that found nothing.
  missing: Named[]
  countries: Named[]
  devices: Named[]
  returning: Named[]
  // How many times someone found the headphones.
  surprises: number
}

interface Report {
  rows?: { dimensionValues?: { value: string }[]; metricValues: { value: string }[] }[]
  metadata?: { timeZone?: string }
}

export const daysShown = 30

// The last `length` days, ending today, oldest first. This style writes dates as 2027-01-31.
export function lastDays(length: number, now = new Date(), timeZone?: string): string[] {
  const today = new Date(`${now.toLocaleDateString('en-CA', { timeZone })}T12:00:00Z`)
  return Array.from({ length }, (_, index) => {
    const day = new Date(today)
    day.setUTCDate(day.getUTCDate() - (length - 1 - index))
    return day.toISOString().slice(0, 10)
  })
}

// How many usernames were picked on each day.
export function countByDay(dates: Date[], days: string[]): Day[] {
  const picked = dates.map((date) => date.toLocaleDateString('en-CA'))
  return days.map((date) => ({ date, count: picked.filter((day) => day === date).length }))
}

// When each username was picked, leaving out mine.
export async function usernameDates(db: Firestore, isMine: (uid: string) => boolean): Promise<Date[]> {
  const { docs } = await getDocs(collection(db, 'users'))
  return docs.filter(({ id }) => !isMine(id)).map((person) => (person.data().createdAt as Timestamp).toDate())
}

// Google names the address people came from, and one place can have several.
const places: [RegExp, string][] = [
  [/linkedin|lnkd\.in/, 'LinkedIn'],
  [/instagram/, 'Instagram'],
  [/facebook|^fb$/, 'Facebook'],
  [/^t\.co$|twitter|^x\.com$/, 'Twitter'],
  [/^google/, 'Google'],
  [/github/, 'GitHub'],
  [/bricoded/, 'BriCoded'],
]

export function sourceName(source: string) {
  if (source === '(direct)') return 'Direct or unknown'
  if (source === '(not set)' || source === '') return 'Unknown'
  return places.find(([pattern]) => pattern.test(source.toLowerCase()))?.[1] ?? source
}

const pageNames: Record<string, string> = {
  '/': 'Collection',
  '/favorites': 'Favorites',
  '/stats': 'Stats',
  '/suggest': 'Suggest',
  '/about': 'About',
  '/privacy': 'Privacy',
  '/contact': 'Contact',
  '/account': 'Account',
  '/my-cds': 'My CDs',
}

const albumId = (path: string) => path.match(/^\/album\/([^/]+)/)?.[1]

export function pageName(path: string) {
  const clean = path.replace(/(.)\/+$/, '$1')
  return pageNames[clean] ?? clean
}

const capital = (word: string) => word.charAt(0).toUpperCase() + word.slice(1)

// Adds up rows that get the same name, biggest first. Rows with no name are left out.
function named(report: Report, toName: (...values: string[]) => string | undefined, most = 6): Named[] {
  const totals = new Map<string, number>()
  for (const { dimensionValues = [], metricValues } of report.rows ?? []) {
    const name = toName(...dimensionValues.map(({ value }) => value))
    if (name) totals.set(name, (totals.get(name) ?? 0) + Number(metricValues[0].value))
  }
  return [...totals]
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, most)
}

// The reports come back in the order of `requests`.
export function readReports(
  [daily, week, sources, paths, things, countries, devices, returning]: Report[],
  albumTitle: (id: string) => string | undefined,
  now = new Date(),
): Visits {
  // Google writes dates as 20270131, and leaves out days with no visitors.
  const counts = new Map(daily.rows?.map((row) => [row.dimensionValues?.[0].value, Number(row.metricValues[0].value)]))
  const known = (value: string) => (value === '(not set)' || value === '' ? 'Unknown' : capital(value))
  const thing = (wanted: string) => (type: string, name: string) => (type === wanted ? name : undefined)
  return {
    days: lastDays(daysShown, now, daily.metadata?.timeZone).map((date) => ({ date, count: counts.get(date.replaceAll('-', '')) ?? 0 })),
    thisWeek: Number(week.rows?.[0]?.metricValues[0].value ?? 0),
    sources: named(sources, sourceName),
    pages: named(paths, (path) => (albumId(path) ? undefined : pageName(path))),
    albums: named(paths, (path) => {
      const id = albumId(path)
      return id && (albumTitle(id) ?? 'Deleted albums')
    }, 10),
    songs: named(things, thing('song'), 10),
    missing: named(things, thing('missing'), 10),
    countries: named(countries, known),
    devices: named(devices, known),
    returning: named(returning, (value) => ({ new: 'New', returning: 'Returning' })[value] ?? 'Unknown'),
    surprises: named(things, thing('surprise'))[0]?.count ?? 0,
  }
}

const month = [{ startDate: `${daysShown - 1}daysAgo`, endDate: 'today' }]
const byMonth = (metric: string, ...dimensions: string[]) => ({
  dateRanges: month,
  dimensions: dimensions.map((name) => ({ name })),
  metrics: [{ name: metric }],
})
const requests = [
  byMonth('activeUsers', 'date'),
  { dateRanges: [{ startDate: '6daysAgo', endDate: 'today' }], metrics: [{ name: 'activeUsers' }] },
  byMonth('activeUsers', 'sessionSource'),
  byMonth('screenPageViews', 'pagePath'),
  byMonth('eventCount', 'contentType', 'contentId'),
  byMonth('activeUsers', 'country'),
  byMonth('activeUsers', 'deviceCategory'),
  byMonth('activeUsers', 'newVsReturning'),
]

// Asks Google Analytics. Throws a message I can act on.
export async function getVisits(propertyId: string, token: string, albumTitle: (id: string) => string | undefined): Promise<Visits> {
  // Google takes up to five at a time.
  const reports = await Promise.all([requests.slice(0, 5), requests.slice(5)].map((some) => ask(propertyId, token, some)))
  return readReports(reports.flat(), albumTitle)
}

async function ask(propertyId: string, token: string, some: typeof requests): Promise<Report[]> {
  const response = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:batchRunReports`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ requests: some }),
  })
  const answer = await response.json()
  if (response.ok) return answer.reports
  console.error(answer)
  const reasons = JSON.stringify(answer.error?.details ?? [])
  if (reasons.includes('SERVICE_DISABLED')) throw new Error('Turn on "Google Analytics Data API" in Google Cloud, wait a few minutes, then try again.')
  if (reasons.includes('SCOPE_INSUFFICIENT')) throw new Error('Connect again, and tick the box that lets this site see your Google Analytics data.')
  if (response.status === 401) throw new Error('The connection ran out. Connect again.')
  if (response.status === 403) throw new Error("This Google account can't open BriListens in Google Analytics.")
  throw new Error('Google Analytics did not answer. Try again.')
}
