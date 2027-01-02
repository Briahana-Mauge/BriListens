import { cover } from '../cover.ts'
import { Link } from 'react-router'
import type { Album } from '../albums.ts'
import { neighbors, relatedArtists, type ArtistPair } from '../related.ts'
import styles from './AlbumExplorer.module.css'

// The CDs on either side of this one, in the order of the collection page. The ends meet.
export function PreviousNext({ album, albums }: { album: Album; albums: Album[] }) {
  // Holds the spot until the collection loads, so the page does not get pushed down.
  if (albums.length === 0) return <div className={styles.turn} />
  const sides = neighbors(album.id, albums)
  if (!sides) return null
  const [previous, next] = sides
  return (
    <nav className={styles.turn} aria-label="Previous and next CD">
      <Link to={`/album/${previous.id}`} aria-label={`Previous CD: ${previous.title} by ${previous.artist}`}>
        <span aria-hidden="true">←</span>
        <SmallCover album={previous} />
        <span className={styles.words}>
          <small>Previous CD</small>
          <b>{previous.title}</b>
        </span>
      </Link>
      <Link to={`/album/${next.id}`} aria-label={`Next CD: ${next.title} by ${next.artist}`}>
        <span className={styles.words}>
          <small>Next CD</small>
          <b>{next.title}</b>
        </span>
        <SmallCover album={next} />
        <span aria-hidden="true">→</span>
      </Link>
    </nav>
  )
}

function SmallCover({ album }: { album: Album }) {
  return album.artworkUrl ? <img {...cover(album.artworkUrl, 100)} alt="" width={30} height={30} /> : <i />
}

export function RelatedArtists({ album, albums, pairs }: { album: Album; albums: Album[]; pairs: ArtistPair[] }) {
  const related = relatedArtists(album, albums, pairs)
  if (related.length === 0) return null
  return (
    <section className={styles.related}>
      <h2>Related artists</h2>
      <ul>
        {related.map(({ name, why, album: theirs }) => (
          <li key={name}>
            <Link to={`/?${new URLSearchParams({ artist: name })}`}>
              {theirs.artworkUrl ? <img loading="lazy" {...cover(theirs.artworkUrl, 200)} alt="" width={64} height={64} /> : <span className={styles.blank} />}
              <span>
                <b>{name}</b>
                <small>{why}</small>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
