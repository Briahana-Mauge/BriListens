import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useParams } from 'react-router'
import { albumNumberName, editionKinds, genreNames, getAlbum, labelNames, specialties, type Album as AlbumData, type IconKind } from '../albums.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import InsertsReminder from '../components/InsertsReminder.tsx'
import { AlbumIcon } from '../components/AlbumIcon.tsx'
import Comments from '../components/Comments.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import Ratings from '../components/Ratings.tsx'
import TrackList from '../components/TrackList.tsx'
import { db } from '../firebase.ts'
import { countHiddenTracks } from '../trackOrder.ts'
import { usePageTitle } from '../usePageTitle.ts'
import styles from './Album.module.css'

function longDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

// "Standard" becomes "Standard edition". "Special Edition" stays as it is.
function editionName(edition: string) {
  return /edition|version/i.test(edition) ? edition : `${edition} edition`
}

// Hidden from screen readers, because the words in the pill say the same thing.
function pillIcon(kind: IconKind) {
  return (
    <span key={kind} className={styles.pillIcon} aria-hidden="true">
      <AlbumIcon kind={kind} />
    </span>
  )
}

function jumpToComments(event: MouseEvent) {
  const comments = document.getElementById('comments')
  if (!comments) return
  event.preventDefault()
  const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  comments.focus({ preventScroll: true })
  comments.scrollIntoView({ behavior: lessMotion ? 'instant' : 'smooth' })
}

const lyrics = {
  clean: 'Clean version',
  explicit: 'Explicit version',
}

export default function Album() {
  const { id } = useParams()
  const { isOwner } = useAuth()
  const [album, setAlbum] = useState<AlbumData | null | undefined>(undefined)
  const [error, setError] = useState('')
  const [commentCount, setCommentCount] = useState(0)
  usePageTitle(album ? `${album.title} by ${album.artist}` : undefined)

  useEffect(() => {
    const fetchAlbum = async () => {
      if (!db || !id) {
        setError("Could not retrieve album data")
        return
      }
      try {
        const albumsList = await getAlbum(db, id)
        setAlbum(albumsList)
      } catch (err) {
        console.error(err)
        setError("Failed to fetch album")
      }
    }

    fetchAlbum()
  }, [id])

  const hiddenTracks = album ? countHiddenTracks(album) : 0

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {album === undefined && !error && <LoadingCD message="Loading album..." />}
      {album === null && <p>We couldn't find that CD in Bri's collection.</p>}
      {album && (
        <div className={styles.page}>
          <div className={album.artworkUrl ? styles.top : undefined}>
            {album.artworkUrl && (
              <div className={album.discCount ? `${styles.case} ${styles.double}` : styles.case}>
                <img src={album.artworkUrl.replace('100x100bb', '600x600bb')} alt="" width={300} height={300} />
              </div>
            )}
            <div>
              <h1 className={styles.title}>
                <ExplicitTitle title={album.title} isExplicit={album.explicitness === 'explicit'} />
              </h1>
              <div className={styles.byline}>
                <p className={styles.artist}>{album.artist}</p>
                <a href="#comments" className={styles.bubble} onClick={jumpToComments}>
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path
                      d="M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4.5V17H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"
                      fill="currentColor"
                    />
                  </svg>
                  {commentCount > 0
                    ? `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`
                    : 'Leave a comment'}
                </a>
              </div>
              <h2 className={styles.groupTitle}>About the album</h2>
              <ul className={styles.tags}>
                {album.albumNumber && <li>{albumNumberName(album.albumNumber)} album</li>}
                {specialties(album).map((name) => (
                  <li key={name}>{name}</li>
                ))}
                <li>{album.releaseDate ? longDate(album.releaseDate) : album.year}</li>
                {labelNames(album).map((name) => (
                  <li key={name}>{name}</li>
                ))}
                {genreNames(album).map((name) => (
                  <li key={name}>{name}</li>
                ))}
              </ul>
              <h2 className={styles.groupTitle}>About Bri's CD</h2>
              <ul className={`${styles.tags} ${styles.owned}`}>
                <li>
                  {editionKinds(album.edition).map(pillIcon)}
                  {album.edition ? editionName(album.edition) : 'Edition not filled in'}
                </li>
                <li>
                  {album.hasComputerExtras && pillIcon('cdRom')}
                  {/* Not "1 CD", which could sound like how many copies I own. */}
                  {album.discCount ? `${album.discCount} disc set` : 'Single disc'}
                  {album.hasComputerExtras && ' with CD-ROM extras'}
                </li>
                {album.hasDvd && <li>{pillIcon('dvd')}Comes with a DVD</li>}
                {hiddenTracks > 0 && (
                  <li>{hiddenTracks > 1 ? `${hiddenTracks} hidden tracks` : 'Hidden track'}</li>
                )}
                {album.bonusSongs && (
                  <li>{album.bonusSongs.length > 1 ? `${album.bonusSongs.length} bonus tracks` : 'Bonus track'}</li>
                )}
                {album.specialBonusSongs && (
                  <li>
                    {album.specialBonusSongs.length > 1
                      ? `${album.specialBonusSongs.length} special bonus tracks`
                      : 'Special bonus track'}
                  </li>
                )}
                {album.explicitness !== 'na' && <li>{lyrics[album.explicitness]}</li>}
              </ul>
              <Ratings albumId={album.id} brisRating={album.myRating} />
              {isOwner && (
                <p className={styles.edit}>
                  {album.needsInserts && <InsertsReminder />}
                  <Link className={buttons.silver} to={`/admin?edit=${album.id}`}>
                    Edit this CD
                  </Link>
                </p>
              )}
              {album.myNotes && (
                <section className={styles.notes}>
                  <h2>Bri's notes</h2>
                  <p>{album.myNotes}</p>
                </section>
              )}
            </div>
          </div>
          {(album.itunesCollectionId || album.extraTracks) && (
            <TrackList
              collectionId={album.itunesCollectionId}
              explicitness={album.explicitness}
              artworkUrl={album.artworkUrl}
              hiddenTrackIds={album.hiddenTrackIds}
              explicitTrackIds={album.explicitTrackIds}
              trackNumbers={album.trackNumbers}
              extraTracks={album.extraTracks}
              secretSongs={album.secretSongs}
              favoriteSongs={album.favoriteSongs}
              bonusSongs={album.bonusSongs}
              specialBonusSongs={album.specialBonusSongs}
              discCount={album.discCount}
              discStarts={album.discStarts}
            />
          )}
          <Comments albumId={album.id} onCount={setCommentCount} />
        </div>
      )}
    </>
  )
}