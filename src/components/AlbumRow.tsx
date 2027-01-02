import { Link } from 'react-router'
import { albumIcons, type Album } from '../albums.ts'
import { cover } from '../cover.ts'
import { AlbumIcon } from './AlbumIcon.tsx'
import styles from './AlbumRow.module.css'
import ExplicitTitle from './ExplicitTitle.tsx'
import InsertsReminder from './InsertsReminder.tsx'
import OnlyYou from './OnlyYou.tsx'
import ScratchedReminder from './ScratchedReminder.tsx'

// A few words about an album, for people who would rather read than look at covers.
export default function AlbumRow({ album, isOwner }: { album: Album; isOwner: boolean }) {
  return (
    <Link to={`/album/${album.id}`} className={styles.row}>
      {album.artworkUrl ? (
        <img loading="lazy" {...cover(album.artworkUrl, 100)} alt="" width={40} height={40} />
      ) : (
        <span className={styles.noCover} />
      )}
      <span className={styles.words}>
        <span className={styles.title}>
          <ExplicitTitle title={album.title} isExplicit={album.explicitness === 'explicit'}>
            {albumIcons(album).map((kind) => (
              <span key={kind} className={styles.icon}>
                <AlbumIcon kind={kind} />
              </span>
            ))}
          </ExplicitTitle>
        </span>{' '}
        <span className={styles.details}>
          {album.artist}, {album.year}
        </span>
        {isOwner && (album.needsInserts || album.doesNotPlay || album.isPrivate) && (
          <span className={styles.reminder}>
            {album.isPrivate && <OnlyYou />} {album.needsInserts && <InsertsReminder />} {album.doesNotPlay && <ScratchedReminder />}
          </span>
        )}
      </span>
    </Link>
  )
}
