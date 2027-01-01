import { useState } from 'react'
import { Link } from 'react-router'
import { isWaiting, statusNames, type SuggestedAlbum } from '../suggestions.ts'
import buttons from './Button.module.css'
import styles from './SuggestionParts.module.css'

// The label on a suggested album. One I own links to its page.
export function SuggestionLabel({ album, ownedId }: { album: SuggestedAlbum; ownedId?: string }) {
  if (isWaiting(album)) return <span className={`${styles.pill} ${styles.waiting}`}>Waiting for approval</span>
  if (album.status === 'added' && ownedId) {
    return (
      <Link to={`/album/${ownedId}`} className={styles.pill}>
        {statusNames.added}
      </Link>
    )
  }
  return <span className={`${styles.pill} ${styles[album.status] ?? ''}`}>{statusNames[album.status]}</span>
}

// Lets people delete their own suggestion, after asking first.
export function TakeBack({ title, onDelete }: { title: string; onDelete: () => void }) {
  const [asking, setAsking] = useState(false)
  if (!asking) {
    return (
      <button key="ask" type="button" className={buttons.link} onClick={() => setAsking(true)}>
        Delete<span className={styles.hidden}> your suggestion of {title}</span>
      </button>
    )
  }
  return (
    <span key="confirm">
      Take it back?{' '}
      <button type="button" autoFocus className={buttons.link} onClick={() => setAsking(false)}>
        Keep it
      </button>{' '}
      <button type="button" className={buttons.link} onClick={onDelete}>
        Yes, delete
      </button>
    </span>
  )
}
