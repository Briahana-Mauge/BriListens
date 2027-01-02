import { cover } from '../cover.ts'
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import { albumNumberName, listAlbums, type Album } from '../albums.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import LoadingCD from '../components/LoadingCD.tsx'
import MessageForm from '../components/MessageForm.tsx'
import SignInButton from '../components/SignInButton.tsx'
import StatsBoard from '../components/StatsBoard.tsx'
import { db } from '../firebase.ts'
import { compareRatings, enoughRatings, type Comparison } from '../comparing.ts'
import { getLayouts, saveLayouts } from '../layouts.ts'
import { biggestGaps, collectionStats, type Count } from '../stats.ts'
import type { BoxId, Saved } from '../statsLayout.ts'
import styles from './Stats.module.css'
import { usePageTitle } from '../usePageTitle.ts'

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
  // Whose ratings are beside mine depends on who is signed in.
  const [comparison, setComparison] = useState<(Comparison & { uid?: string }) | null>(null)

  const { user, loading, isOwner } = useAuth()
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
    listAlbums(db)
      .then((found) => {
        setAlbums(found)
        setPick(Math.floor(Math.random() * found.length))
      })
      .catch((caught) => {
        console.error(caught)
        setError('Some of the numbers did not load. Reload to try again.')
      })
  }, [])

  // I rate in Admin, so for me it is always the visitor average.
  const comparing = isOwner ? undefined : uid
  useEffect(() => {
    if (!db || loading || !albums) return
    let isCurrent = true
    compareRatings(db, albums, comparing).then(
      (found) => {
        if (isCurrent) setComparison({ ...found, uid: comparing })
      },
      (caught) => {
        console.error(caught)
        setError('Some of the numbers did not load. Reload to try again.')
      },
    )
    return () => {
      isCurrent = false
    }
  }, [albums, loading, comparing])

  const stats = useMemo(() => (albums?.length ? collectionStats(albums) : null), [albums])
  const picked = albums?.[pick]

  function pickAnother() {
    if (!albums || albums.length < 2) return
    // Any of the others, so it never lands on the same one twice in a row.
    setPick((pick + 1 + Math.floor(Math.random() * (albums.length - 1))) % albums.length)
  }

  const mostDecade = stats ? Math.max(...stats.decades.map(({ count }) => count)) : 1
  const compared = comparison?.uid === comparing ? comparison : null
  const isEnough = compared !== null && compared.rated.length >= enoughRatings
  const gaps = isEnough ? biggestGaps(compared.rated) : []
  const isPersonal = Boolean(compared?.isPersonal)
  // Any album will do once I have rated them all.
  const ofMine = albums?.every(({ myRating }) => myRating) ? 'albums' : "of the albums I've rated"
  // How many more until they see their own.
  const toGo = compared?.own === undefined || isPersonal ? 0 : enoughRatings - compared.own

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
                <p className={styles.small}>
                  {isPersonal || (!isOwner && !isEnough) ? 'The biggest gaps between my ratings and yours' : 'The biggest gaps between my ratings and the visitor average'}
                </p>
                {!compared && <p className={styles.verdict}>Comparing ratings...</p>}
                {/* Visitors get what they can do about it instead, below. */}
                {compared && !isEnough && isOwner && (
                  <p className={styles.verdict}>
                    Waiting on visitors. So far, {compared.rated.length} of the {enoughRatings} albums this needs{' '}
                    {compared.rated.length === 1 ? 'has' : 'have'} a rating from both of us.
                  </p>
                )}
                {isEnough && gaps.length === 0 && (
                  <p className={styles.verdict}>{isPersonal ? 'You and I agree on everything so far!' : 'Visitors and I agree on everything so far!'}</p>
                )}
                {gaps.length > 0 && (
                  <ul className={styles.gaps}>
                    {gaps.map(({ album, bri, theirs }) => (
                      <li key={album.id}>
                        <Link to={`/album/${album.id}`}>{album.title}</Link>
                        <span>
                          Me: <b>{bri}</b>
                        </span>
                        <span>
                          {isPersonal ? 'You' : 'Visitors'}: <b>{theirs}</b>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {compared && !user && (
                  <div className={isEnough ? `${styles.small} ${styles.toGo}` : styles.verdict}>
                    <SignInButton label="Sign in" className={buttons.link} /> and rate {enoughRatings} {ofMine} to see how your ratings
                    compare to mine.
                  </div>
                )}
                {toGo > 0 && (
                  <p className={isEnough ? `${styles.small} ${styles.toGo}` : styles.verdict}>
                    Rate {toGo} {compared?.own ? 'more ' : ''}
                    {toGo === 1 && ofMine === 'albums' ? 'album' : ofMine} to see how your ratings compare to mine.
                    {compared?.next && (
                      <>
                        {' '}
                        Try <Link to={`/album/${compared.next.id}`}>{compared.next.title}</Link> next.
                      </>
                    )}
                  </p>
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
