import { cover } from '../cover.ts'
import styles from './FlatCover.module.css'

interface Props {
  album: { title: string; artworkUrl?: string }
  // In pixels. Fills the space it is in without one.
  size?: number
}

// Just the cover, with no case or disc, because those are only for CDs I own.
export default function FlatCover({ album, size }: Props) {
  return (
    <span className={styles.cover} style={size ? { width: size } : undefined}>
      {album.artworkUrl ? (
        <img loading="lazy" {...cover(album.artworkUrl, 600)} alt="" />
      ) : (
        // The title is always written beside the cover too.
        <span aria-hidden="true" className={size ? styles.small : undefined}>
          {album.title}
        </span>
      )}
    </span>
  )
}
