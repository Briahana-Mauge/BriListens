import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { albumNumberName, albumTypes, getAlbum, labelNames, type Album as AlbumData } from '../albums.ts'
import CrownRating from '../components/CrownRating.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import TrackList from '../components/TrackList.tsx'
import { db } from '../firebase.ts'
import styles from './Album.module.css'

function longDate(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    timeZone: 'UTC',
  })
}

function inTheCase(album: AlbumData) {
  const parts = [album.discCount ? `${album.discCount} disc set` : '1 CD']
  if (album.hasDvd) parts.push('DVD')
  if (album.hasComputerExtras) parts.push('CD-ROM extras')
  return parts.join(' + ')
}

// "Standard" becomes "Standard edition". "Special Edition" stays as it is.
function editionName(edition: string) {
  return /edition|version/i.test(edition) ? edition : `${edition} edition`
}

const lyrics = {
  clean: 'Clean version',
  explicit: 'Explicit version',
}

export default function Album() {
  const { id } = useParams()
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
                {albumTypes(album).map((type) => (
                  <li key={type}>
                    {album.albumNumber && type === albumNumberName(album.albumNumber) ? `${type} album` : type}
                  </li>
                ))}
                <li>{album.releaseDate ? longDate(album.releaseDate) : album.year}</li>
                {labelNames(album).map((name) => (
                  <li key={name}>{name}</li>
                ))}
                <li>{album.genre}</li>
              </ul>
              <h2 className={styles.groupTitle}>In Bri's collection</h2>
              <ul className={`${styles.tags} ${styles.owned}`}>
                <li>{album.edition ? editionName(album.edition) : 'Edition not filled in'}</li>
                <li>{inTheCase(album)}</li>
                {album.secretSongs && (
                  <li>{album.secretSongs.length > 1 ? `${album.secretSongs.length} hidden tracks` : 'Hidden track'}</li>
                )}
                {album.explicitness !== 'na' && <li>{lyrics[album.explicitness]}</li>}
              </ul>
              <p className={styles.rating}>
                Bri's rating: {album.myRating ? <CrownRating rating={album.myRating} /> : 'Not rated yet'}
              </p>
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
              discCount={album.discCount}
              discStarts={album.discStarts}
            />
          )}
        </div>
      )}
    </>
  )
}