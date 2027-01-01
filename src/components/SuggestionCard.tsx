import { useState } from 'react'
import { Link } from 'react-router'
import { isWaiting, statusNames, type SuggestedAlbum, type Suggestion } from '../suggestions.ts'
import buttons from './Button.module.css'
import FlatCover from './FlatCover.tsx'
import styles from './SuggestionCard.module.css'

interface Props {
  album: SuggestedAlbum
  ownedId?: string
  // The visitor's own suggestion of this album, which they can take back.
  mine?: Suggestion
  onRemove: (id: string) => void
}

export default function SuggestionCard({ album, ownedId, mine, onRemove }: Props) {
  const [asking, setAsking] = useState(false)
  const waiting = isWaiting(album)
  const withReason = album.from.find((item) => item.reason)

  return (
    <li className={styles.card}>
      <FlatCover album={album} />
      <div>
        <h3>{album.title}</h3>
        <p>{album.artist}</p>
      </div>
      <p className={styles.pills}>
        {waiting && <span className={styles.waiting}>Waiting for approval</span>}
        {!waiting &&
          (album.status === 'added' && ownedId ? (
            <Link to={`/album/${ownedId}`}>{statusNames.added}</Link>
          ) : (
            <span className={styles[album.status]}>{statusNames[album.status]}</span>
          ))}
      </p>
      {withReason && <blockquote>{withReason.reason}</blockquote>}
      <p className={styles.from}>From {album.from.length > 1 ? `${album.from.length} people` : album.from[0].username}</p>
      {mine && (
        <p className={styles.from}>
          {asking ? (
            <span key="confirm">
              Take it back?{' '}
              <button type="button" autoFocus className={buttons.link} onClick={() => setAsking(false)}>
                Keep it
              </button>{' '}
              <button type="button" className={buttons.link} onClick={() => onRemove(mine.id)}>
                Yes, delete
              </button>
            </span>
          ) : (
            <button key="ask" type="button" className={buttons.link} onClick={() => setAsking(true)}>
              Delete<span className={styles.hidden}> your suggestion of {album.title}</span>
            </button>
          )}
        </p>
      )}
    </li>
  )
}
