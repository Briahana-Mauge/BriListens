import { cover } from '../cover.ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { albumNumberName, listAlbums, type Album } from '../albums.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import LoadingCD from '../components/LoadingCD.tsx'
import MessageForm from '../components/MessageForm.tsx'
import StatsBoard from '../components/StatsBoard.tsx'
import { db } from '../firebase.ts'
import { getLayouts, saveLayouts } from '../layouts.ts'
import { getVisitorRatings } from '../ratings.ts'
import { biggestGaps, collectionStats, type Count, type Gap } from '../stats.ts'
import type { BoxId, Saved } from '../statsLayout.ts'
import styles from './Stats.module.css'
import { usePageTitle } from '../usePageTitle.ts'

// How many albums need both my rating and a visitor's before comparing says anything.
const enoughRatings = 5

const longDate = (date: Date, timeZone?: string) =>
  date.toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone })

function Tile({ number, children }: { number: number; children: string }) {
  return (
    <p className={styles.tile}>
      <strong>{number}</strong> {children}
    </p>
  )
}

function Cover({ album }: { album: Album }) {
  return album.artworkUrl ? (
    <img className={styles.cover} loading="lazy" {...cover(album.artworkUrl, 400)} alt="" />
  ) : (
    <span className={styles.cover} />
  )
}

// A bar for each name. With a filter, each one opens the collection showing only those CDs.
function Bars({ counts, filter }: { counts: Count[]; filter?: 'artist' | 'label' | 'genre' }) {
  const most = Math.max(...counts.map(({ count }) => count))
  return (
    <ul className={styles.rows}>
      {counts.map(({ name, count }) => {
        const row = (
          <>
            <span>{name}</span>
            <span aria-hidden="true">
              <i style={{ width: `${(count / most) * 100}%` }} />
            </span>
            <b>{count}</b>
          </>
        )
        return (
          <li key={name}>
            {filter ? (
              <Link to={`/?${new URLSearchParams({ [filter]: name })}`} className={styles.row}>
                {row}
              </Link>
            ) : (
              <span className={styles.row}>{row}</span>
            )}
          </li>
        )
      })}
    </ul>
  )
}

function cameOut({ releaseDate, year }: Album) {
  return `Came out ${releaseDate ? longDate(new Date(releaseDate), 'UTC') : `in ${year}`}`
}

function Featured({ heading, subheading, album, note }: { heading: string; subheading?: string; album: Album; note: string }) {
  return (
    <section className={`${styles.card} ${styles.featured}`}>
      <Cover album={album} />
      <div>
        <h2>{heading}</h2>
        {subheading && <p className={`${styles.small} ${styles.subheading}`}>{subheading}</p>}
        <p className={styles.big}>
          <Link to={`/album/${album.id}`}>{album.title}</Link>
        </p>
        <p>{album.artist}</p>
        <p className={styles.small}>{note}</p>
      </div>
    </section>
  )
}

export default function Stats() {
  usePageTitle('Stats')
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
  const [pick, setPick] = useState(0)
  const [rated, setRated] = useState<Gap[] | null>(null)

  const { user, loading } = useAuth()
  const uid = user?.uid
  // Whose layouts they are, so one person's never show for the next.
  const [theirs, setTheirs] = useState<{ uid: string; saved: Saved | null } | null>(null)
  const saved = theirs && theirs.uid === uid ? theirs.saved : null
  const layoutFailed = theirs !== null && theirs.uid === uid && theirs.saved === null

  useEffect(() => {
    if (!db || !uid) return
    getLayouts(db, uid).then(
      (found) => setTheirs({ uid, saved: found }),
      (caught) => {
        console.error(caught)
        setTheirs({ uid, saved: null })
      },
    )
  }, [uid])

  // Shows right away. If it can't be saved, the page goes back to how it was.
  async function save(next: Saved) {
    if (!db || !uid) return
    setTheirs({ uid, saved: next })
    try {
      await saveLayouts(db, uid, next)
    } catch (caught) {
      setTheirs({ uid, saved })
      throw caught
    }
  }

  useEffect(() => {
    if (!db) return
    const store = db
    listAlbums(store)
      .then(async (found) => {
        setAlbums(found)
        setPick(Math.floor(Math.random() * found.length))
        // Only the ones I rated, because there is nothing to compare the rest to.
        const mine = found.filter(({ myRating }) => myRating)
        const visitors = await Promise.all(mine.map(({ id }) => getVisitorRatings(store, id)))
        setRated(
          mine.flatMap((album, index) => {
            const { average } = visitors[index]
            return average === null ? [] : { album, bri: album.myRating!, visitors: Math.round(average * 10) / 10 }
          }),
        )
      })
      .catch((caught) => {
        console.error(caught)
        setError('Some of the numbers did not load. Reload to try again.')
      })
  }, [])

  const stats = useMemo(() => (albums?.length ? collectionStats(albums) : null), [albums])
  const picked = albums?.[pick]

  function pickAnother() {
    if (!albums || albums.length < 2) return
    // Any of the others, so it never lands on the same one twice in a row.
    setPick((pick + 1 + Math.floor(Math.random() * (albums.length - 1))) % albums.length)
  }

  const mostDecade = stats ? Math.max(...stats.decades.map(({ count }) => count)) : 1
  const gaps = rated && rated.length >= enoughRatings ? biggestGaps(rated) : []

  // Waits for sign-in and their layout too, so the page doesn't rearrange itself in front of them.
  const isReady = albums && !loading && (!user || saved || layoutFailed)

  const contents: Partial<Record<BoxId, ReactNode>> = albums && stats && picked ? {
    albums: <Tile number={albums.length}>albums</Tile>,
    years: <Tile number={stats.lastYear - stats.firstYear}>{`years of music, ${stats.firstYear} to ${stats.lastYear}`}</Tile>,
    debuts: <Tile number={stats.debuts}>debut albums</Tile>,
    crowned: <Tile number={stats.crownedSongs}>crowned songs</Tile>,
    decades: (<section className={styles.card}>
              <h2>
                {stats.topDecade.count * 2 > albums.length ? 'Mostly' : 'More from'} the {stats.topDecade.name}
              </h2>
              <p className={styles.small}>Albums by decade. Click a bar to see them.</p>
              <ul className={styles.columns}>
                {stats.decades.map(({ name, count }) => (
                  <li key={name}>
                    <Link to={`/?year=${name}`}>
                      <b>
                        {count}
                        <span className={styles.hidden}> {count === 1 ? 'album' : 'albums'} from the </span>
                      </b>
                      <i style={{ height: `${(count / mostDecade) * 150}px` }} />
                      <span>{name}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>),
    genres: (<section className={styles.card}>
              <h2>Top genres</h2>
              <p className={styles.small}>Some albums have more than one. Click a name to see them.</p>
              <Bars counts={stats.genres} filter="genre" />
            </section>),
    artists: (<section className={styles.card}>
              <h2>Most collected artists</h2>
              <p className={styles.small}>Albums by each artist. Click a name to see them.</p>
              <Bars counts={stats.artists} filter="artist" />
            </section>),
    labels: (<section className={styles.card}>
              <h2>Most collected labels</h2>
              <p className={styles.small}>Albums on each label. Click a name to see them.</p>
              <Bars counts={stats.labels} filter="label" />
            </section>),
    earliest: <Featured
              heading="Earliest release"
              album={stats.oldest}
              note={cameOut(stats.oldest)}
            />,
    latest: <Featured heading="Latest release" album={stats.latest} note={cameOut(stats.latest)} />,
    newest: (<Featured
              heading="Newest addition"
              album={stats.newest}
              note={stats.newest.addedAt ? `Added ${longDate(stats.newest.addedAt.toDate())}` : String(stats.newest.year)}
            />),
    deep: stats.furthest?.albumNumber && (<Featured
                heading="Deep in the discography"
                subheading="Somebody's been cranking out albums!"
                album={stats.furthest}
                note={`Their ${albumNumberName(stats.furthest.albumNumber).toLowerCase()} studio album`}
              />),
    once: stats.oneAndDone.length > 0 && (<section className={styles.card}>
              <h2>So good, they only did it once</h2>
              <p className={styles.small}>One studio album, no follow-up needed. Mic drop! 🎤</p>
              <ul className={styles.covers}>
                {stats.oneAndDone.map((album) => (
                  <li key={album.id}>
                    <Link to={`/album/${album.id}`}>
                      <Cover album={album} />
                      <b>{album.title}</b>
                      <span>
                        {album.artist}, {album.year}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>),
    clean: (<section className={styles.card}>
              <h2>Clean or explicit?</h2>
              <p className={styles.small}>Clean includes albums with no curse words to begin with.</p>
              <Bars
                counts={[
                  { name: 'Clean', count: stats.clean },
                  { name: 'Explicit', count: stats.explicit },
                ].sort((a, b) => b.count - a.count)}
              />
              <p className={styles.verdict}>
                {stats.clean === stats.explicit
                  ? 'Right down the middle!'
                  : `${Math.round((Math.max(stats.clean, stats.explicit) / albums.length) * 100)}% ${stats.clean > stats.explicit ? 'clean' : 'explicit'}!`}
              </p>
            </section>),
    disagree: (<section className={styles.card}>
                <h2>Where we disagree</h2>
                <p className={styles.small}>The biggest gaps between my ratings and yours</p>
                {!rated && <p className={styles.verdict}>Comparing ratings...</p>}
                {rated && rated.length < enoughRatings && (
                  <p className={styles.verdict}>Not enough ratings yet. Rate a few albums and see if we match!</p>
                )}
                {rated && rated.length >= enoughRatings && gaps.length === 0 && <p className={styles.verdict}>We agree on everything so far!</p>}
                {gaps.length > 0 && (
                  <ul className={styles.gaps}>
                    {gaps.map(({ album, bri, visitors }) => (
                      <li key={album.id}>
                        <Link to={`/album/${album.id}`}>{album.title}</Link>
                        <span>
                          Me: <b>{bri}</b>
                        </span>
                        <span>
                          You: <b>{visitors}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </section>),
    random: (<section className={styles.card}>
            <h2>Not sure what to listen to?</h2>
            <p className={styles.small}>Here's a random CD for you to check out.</p>
            <div className={`${styles.featured} ${styles.pick}`}>
              <Cover key={picked.id} album={picked} />
              <div>
                <div aria-live="polite">
                  <p className={styles.big}>{picked.title}</p>
                  <p>
                    {picked.artist}, {picked.year}
                  </p>
                </div>
                <p className={styles.actions}>
                  <button type="button" className={`${buttons.silver} ${buttons.blue}`} onClick={pickAnother}>
                    Show another
                  </button>
                  <Link className={buttons.silver} to={`/album/${picked.id}`}>
                    Go to this album
                  </Link>
                </p>
              </div>
            </div>
          </section>),
  } : {}

  return (
    <div className={styles.page}>
      {!(isReady && stats) && <h1>By the numbers</h1>}
      {error && <p role="alert">{error}</p>}
      {layoutFailed && <p role="alert">Your layouts did not load. Reload to try again.</p>}
      {!isReady && !error && <LoadingCD message="Counting CDs..." />}
      {albums?.length === 0 && <p>No albums yet.</p>}
      {isReady && stats && (
        <StatsBoard
          heading={
            <>
              <h1>By the numbers</h1>
              <p className={styles.intro}>What {albums.length} albums say about me.</p>
            </>
          }
          contents={contents}
          saved={saved}
          isSignedIn={user !== null}
          onSave={save}
        />
      )}
      {isReady && stats && (
        <section className={`${styles.card} ${styles.idea}`}>
          <h2>What else would you like to see?</h2>
          <p className={styles.small}>Have an idea for another stat? Send it to me!</p>
          <MessageForm topics={['An idea for the Stats page']} label="Your idea" button="Send my idea" />
        </section>
      )}
    </div>
  )
}
