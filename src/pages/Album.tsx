import { cover } from '../cover.ts'
import { useEffect, useState, type MouseEvent } from 'react'
import { Link, useParams } from 'react-router'
import { albumNumberName, editionKinds, genreNames, getAlbum, labelNames, lastAlbumName, listAlbums, specialties, type Album as AlbumData, type IconKind } from '../albums.ts'
import { getSongs, getTracks } from '../apple.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import InsertsReminder from '../components/InsertsReminder.tsx'
import ScratchedReminder from '../components/ScratchedReminder.tsx'
import OnlyYou from '../components/OnlyYou.tsx'
import { AlbumIcon } from '../components/AlbumIcon.tsx'
import { PreviousNext, RelatedArtists } from '../components/AlbumExplorer.tsx'
import Comments from '../components/Comments.tsx'
import CrownRating from '../components/CrownRating.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import Ratings from '../components/Ratings.tsx'
import TrackList from '../components/TrackList.tsx'
import { db } from '../firebase.ts'
import { getArtistPairs, neighbors, type ArtistPair } from '../related.ts'
import { countHiddenTracks, linkedSongIds } from '../trackOrder.ts'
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

// Gets a CD's songs and cover ready before anyone opens it. If that fails, its own page tries again.
function loadEarly(album: AlbumData) {
  if (album.artworkUrl) {
    const { crossOrigin = null, src } = cover(album.artworkUrl, 600)
    Object.assign(new Image(), { crossOrigin, src })
  }
  if (album.itunesCollectionId) getTracks(album.itunesCollectionId).catch(() => {})
  const linked = linkedSongIds(album.extraTracks)
  if (linked.length) getSongs(linked).catch(() => {})
}

const lyrics = {
  clean: 'Clean version',
  explicit: 'Explicit version',
}

export default function Album() {
  const { id } = useParams()
  const { isOwner } = useAuth()
  const [loaded, setLoaded] = useState<AlbumData | null | undefined>(undefined)
  const [error, setError] = useState('')
  // For the CDs on either side, and related artists. The page works without them.
  const [collection, setCollection] = useState<AlbumData[]>([])
  const [pairs, setPairs] = useState<ArtistPair[]>([])
  const [commentCount, setCommentCount] = useState(0)
  // The collection is already here when someone flips from CD to CD, so the next one shows at once.
  const album = loaded?.id === id ? loaded : (collection.find((one) => one.id === id) ?? loaded)
  // These come with the collection, and only when I am the one signed in.
  const { ownNote, doesNotPlay } = (isOwner && collection.find((one) => one.id === id)) || {}
  usePageTitle(album ? `${album.title} by ${album.artist}` : undefined)

  useEffect(() => {
    // Someone flipping quickly can be on another CD before this one comes back.
    let isCurrent = true
    const fetchAlbum = async () => {
      if (!db || !id) {
        setError("Could not retrieve album data")
        return
      }
      try {
        const found = await getAlbum(db, id)
        if (!isCurrent) return
        setLoaded(found)
        setError('')
      } catch (err) {
        console.error(err)
        if (!isCurrent) return
        setError("Failed to fetch album")
      }
    }

    fetchAlbum()
    return () => {
      isCurrent = false
    }
  }, [id])

  useEffect(() => {
    if (!db) return
    listAlbums(db).then(setCollection, console.error)
    getArtistPairs(db).then(setPairs, console.error)
  }, [])

  useEffect(() => {
    if (!id) return
    // Waits a moment, so flipping quickly past CDs does not ask Apple about every one.
    const timer = setTimeout(() => neighbors(id, collection)?.forEach(loadEarly), 700)
    return () => clearTimeout(timer)
  }, [id, collection])

  const hiddenTracks = album ? countHiddenTracks(album) : 0
  // Right under the cover, or with the details on a CD that has none.
  const edit = isOwner && album && (
    <p className={styles.edit}>
      <Link className={buttons.silver} to={`/admin?edit=${album.id}`}>
        Edit this CD
      </Link>
      {album.needsInserts && <InsertsReminder />}
      {doesNotPlay && <ScratchedReminder />}
      {album.isPrivate && <OnlyYou />}
    </p>
  )

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {album === undefined && !error && <LoadingCD message="Loading album..." />}
      {album === null && <p>We couldn't find that CD in Bri's collection.</p>}
      {album && (
        <div className={styles.page}>
          <PreviousNext album={album} albums={collection} />
          <div className={album.artworkUrl ? styles.top : undefined}>
            {album.artworkUrl && (
              <div className={styles.left}>
                <div className={album.discCount ? `${styles.case} ${styles.double}` : styles.case}>
                  <img {...cover(album.artworkUrl, 600)} alt="" width={300} height={300} />
                </div>
                {edit}
              </div>
            )}
            <div className={styles.about}>
              <h1 className={styles.title}>
                <ExplicitTitle title={album.title} isExplicit={album.explicitness === 'explicit'} />
              </h1>
              <div className={styles.byline}>
                <p className={styles.artist}>{album.artist}</p>
                {!album.isPrivate && <a href="#comments" className={styles.bubble} onClick={jumpToComments}>
                  <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
                    <path
                      d="M5 3h14a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3h-7l-5 4.5V17H5a3 3 0 0 1-3-3V6a3 3 0 0 1 3-3z"
                      fill="currentColor"
                    />
                  </svg>
                  {commentCount > 0
                    ? `${commentCount} ${commentCount === 1 ? 'comment' : 'comments'}`
                    : 'Leave a comment'}
                </a>}
              </div>
              <h2 className={styles.groupTitle}>About the album</h2>
              <ul className={styles.tags}>
                {album.albumNumber && <li>{albumNumberName(album.albumNumber)} album</li>}
                {lastAlbumName(album) && <li className={album.isOnlyAlbum ? styles.only : styles.final}>{lastAlbumName(album)}</li>}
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
            </div>
            {/* Beside the cover too, or under it when there is less room. */}
            <div className={styles.more}>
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
                {/* My rating. It has a pill of its own. */}
                {album.myRating ? (
                  <li className={styles.rating}>
                    <CrownRating rating={album.myRating} />
                  </li>
                ) : (
                  <li>Bri hasn't rated it yet</li>
                )}
              </ul>
              {/* Nobody else can see a private CD, so there is nothing for visitors to say. */}
              {!album.isPrivate && <Ratings key={album.id} albumId={album.id} upc={album.upc} />}
              {!album.artworkUrl && edit}
              {ownNote && (
                <p className={styles.ownNote}>
                  <b>Note to self:</b> {ownNote}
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
              key={`songs-${album.id}`}
              collectionId={album.itunesCollectionId}
              explicitness={album.explicitness}
              artist={album.artist}
              artworkUrl={album.artworkUrl}
              hiddenTrackIds={album.hiddenTrackIds}
              explicitTrackIds={album.explicitTrackIds}
              trackNumbers={album.trackNumbers}
              extraTracks={album.extraTracks}
              secretSongs={album.secretSongs}
              favoriteSongs={album.favoriteSongs}
              bonusSongs={album.bonusSongs}
              specialBonusSongs={album.specialBonusSongs}
              explicitSongs={album.explicitSongs}
              discCount={album.discCount}
              discStarts={album.discStarts}
            />
          )}
          <RelatedArtists album={album} albums={collection} pairs={pairs} />
          {/* Nobody else can see a private CD, so there is nobody to comment. */}
          {!album.isPrivate && <Comments key={album.id} albumId={album.id} onCount={setCommentCount} />}
        </div>
      )}
    </>
  )
}