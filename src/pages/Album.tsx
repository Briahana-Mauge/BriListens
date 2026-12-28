import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { albumNumberName, editionKinds, genreNames, getAlbum, labelNames, specialties, type Album as AlbumData, type IconKind } from '../albums.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import CrownRating from '../components/CrownRating.tsx'
import { AlbumIcon } from '../components/AlbumIcon.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import TrackList from '../components/TrackList.tsx'
import { db } from '../firebase.ts'
import { countHiddenTracks } from '../trackOrder.ts'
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

const lyrics = {
  clean: 'Clean version',
  explicit: 'Explicit version',
}

export default function Album() {
  const { id } = useParams()
  const { isOwner } = useAuth()
  const [album, setAlbum] = useState<AlbumData | null | undefined>(undefined)
  const [error, setError] = useState('')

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
              <p className={styles.artist}>{album.artist}</p>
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
              <h2 className={styles.groupTitle}>In Bri's collection</h2>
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
                {album.explicitness !== 'na' && <li>{lyrics[album.explicitness]}</li>}
              </ul>
              <p className={styles.rating}>
                Bri's rating: {album.myRating ? <CrownRating rating={album.myRating} /> : 'Not rated yet'}
              </p>
              {isOwner && (
                <p className={styles.edit}>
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
              bonusSongs={album.bonusSongs}
              discCount={album.discCount}
              discStarts={album.discStarts}
            />
          )}
        </div>
      )}
    </>
  )
}