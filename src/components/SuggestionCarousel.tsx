import { useCallback, useEffect, useRef, useState, type TouchEvent } from 'react'
import type { PickedAlbum, SuggestedAlbum } from '../suggestions.ts'
import FlatCover from './FlatCover.tsx'
import styles from './SuggestionCarousel.module.css'
import { SuggestionLabel, TakeBack } from './SuggestionParts.tsx'

interface Props {
  albums: SuggestedAlbum[]
  ownedId: (album: PickedAlbum) => string | undefined
  // The visitor's ID, so they can take back their own.
  uid?: string
  onRemove: (id: string) => void
}

// One large cover at a time, with everyone's full reason, and a faded look at its neighbors. It never moves by itself.
export default function SuggestionCarousel({ albums, ownedId, uid, onRemove }: Props) {
  const [index, setIndex] = useState(0)
  const touch = useRef<{ x: number; y: number } | null>(null)
  // Deleting the last one leaves the index past the end.
  const count = albums.length
  const at = Math.min(index, count - 1)
  const album = albums[at]

  // Goes around, so the last one leads back to the first.
  const move = useCallback((by: number) => setIndex((was) => (Math.min(was, count - 1) + by + count) % count), [count])

  // The left and right keys work from anywhere on the page, without clicking here first.
  useEffect(() => {
    if (count < 2) return
    function onKeyDown(event: KeyboardEvent) {
      const by = event.key === 'ArrowLeft' ? -1 : event.key === 'ArrowRight' ? 1 : 0
      // Leaves shortcuts alone, and the cursor while someone is typing.
      const isTyping = event.target instanceof Element && event.target.closest('input, textarea, select')
      if (!by || isTyping || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      move(by)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [count, move])

  if (!album) return null

  function onTouchStart({ touches }: TouchEvent) {
    touch.current = touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null
  }

  function onTouchEnd({ changedTouches }: TouchEvent) {
    if (!touch.current) return
    const x = changedTouches[0].clientX - touch.current.x
    const y = changedTouches[0].clientY - touch.current.y
    touch.current = null
    // Sideways, and far enough that it was not a tap or a scroll.
    if (Math.abs(x) > 45 && Math.abs(x) > Math.abs(y) * 1.5) move(x > 0 ? -1 : 1)
  }

  // With only two albums, the other one shows on one side instead of both.
  const previous = albums.length > 2 || at > 0 ? albums.at(at - 1) : undefined
  const next = albums.length > 2 || at === 0 ? albums[(at + 1) % albums.length] : undefined
  // The arrows do the same thing, so keyboards and screen readers skip these.
  const preview = (side: string, by: number, neighbor?: SuggestedAlbum) => (
    <div className={`${styles.preview} ${side}`} aria-hidden="true">
      {neighbor && neighbor !== album && (
        <button type="button" tabIndex={-1} onClick={() => move(by)}>
          <FlatCover album={neighbor} />
        </button>
      )}
    </div>
  )

  const reasons = album.from.filter((item) => item.reason)
  const others = album.from.filter((item) => !item.reason).map((item) => item.username)
  const mine = album.from.find((item) => item.uid === uid)
  const arrow = (by: number, label: string, path: string) => (
    <button type="button" className={`${styles.arrow} ${by < 0 ? styles.back : styles.forward}`} aria-label={label} onClick={() => move(by)}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d={path} fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )

  return (
    <section className={styles.carousel} aria-label="Suggested albums, one at a time">
      <div className={styles.stage} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
        {preview(styles.left, -1, previous)}
        {albums.length > 1 && arrow(-1, 'Previous album', 'M15 5l-7 7 7 7')}
        <div key={album.key} className={styles.cover}>
          <FlatCover album={album} />
        </div>
        {albums.length > 1 && arrow(1, 'Next album', 'M9 5l7 7-7 7')}
        {preview(styles.right, 1, next)}
      </div>
      <div className={styles.details}>
        <div aria-live="polite">
          <p className={styles.place}>
            {at + 1} of {albums.length}
          </p>
          <h3>{album.title}</h3>
          <p>{album.artist}</p>
        </div>
        <p>
          <SuggestionLabel album={album} ownedId={ownedId(album)} />
        </p>
        {reasons.map((item) => (
          <figure key={item.id}>
            <blockquote>{item.reason}</blockquote>
            <figcaption>{item.username}</figcaption>
          </figure>
        ))}
        {others.length > 0 && (
          <p className={styles.others}>
            {reasons.length > 0 ? 'Also suggested by' : 'Suggested by'} {others.join(', ')}
          </p>
        )}
        {mine && (
          <p className={styles.others}>
            <TakeBack key={mine.id} title={album.title} onDelete={() => onRemove(mine.id)} />
          </p>
        )}
      </div>
    </section>
  )
}
