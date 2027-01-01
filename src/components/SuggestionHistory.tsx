import { useState } from 'react'
import { hasWords } from '../artists.ts'
import type { PastAlbum } from '../suggestions.ts'
import Pager from './Pager.tsx'
import styles from './SuggestionHistory.module.css'

const perPage = 12
const lastTime = ({ times }: PastAlbum) => times[times.length - 1].at

interface Props {
  // The latest first.
  history: PastAlbum[]
  // True while someone's suggestion of it is still around.
  isStillHere: (album: PastAlbum) => boolean
  onRemove: (album: PastAlbum) => void
}

// Every album ever suggested, kept small however long it gets. Closed until I want it.
export default function SuggestionHistory({ history, isStillHere, onRemove }: Props) {
  const [search, setSearch] = useState('')
  const [sortBy, setSortBy] = useState<'most' | 'latest'>('most')
  const [page, setPage] = useState(0)
  const [removing, setRemoving] = useState<string | null>(null)

  const found = history.filter((album) => hasWords(`${album.title} ${album.artist}`, search))
  // Ties stay with the latest first.
  if (sortBy === 'most') found.sort((a, b) => b.times.length - a.times.length)
  // Removing the only album on the last page goes back one.
  const shown = Math.min(page, Math.max(Math.ceil(found.length / perPage) - 1, 0))

  return (
    <details className={styles.history}>
      <summary>Every album ever suggested ({history.length})</summary>
      <p>
        These stay even if the suggestion or the person's account is deleted, without saying who suggested them. The number
        is how many times.
      </p>
      <div className={styles.tools}>
        <input
          type="search"
          aria-label="Search every album ever suggested"
          placeholder="Search by album or artist"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(0)
          }}
        />
        <select
          aria-label="Sort by"
          value={sortBy}
          onChange={(event) => {
            setSortBy(event.target.value as typeof sortBy)
            setPage(0)
          }}
        >
          <option value="most">Most suggested</option>
          <option value="latest">Latest</option>
        </select>
      </div>
      {found.length === 0 && <p>No albums match that search.</p>}
      <ul>
        {found.slice(shown * perPage, (shown + 1) * perPage).map((album) => {
          const count = album.times.length
          return (
            <li key={album.key}>
              <span
                className={count > 1 ? `${styles.count} ${styles.several}` : styles.count}
                role="img"
                aria-label={count > 1 ? `Suggested ${count} times` : 'Suggested once'}
              >
                {count}×
              </span>
              <span className={styles.album}>
                <b>{album.title}</b>
                <small>
                  {album.artist} · {lastTime(album).toDate().toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' })}
                </small>
              </span>
              {removing === album.key ? (
                <span key="confirm" className={styles.confirm}>
                  <button type="button" autoFocus onClick={() => setRemoving(null)}>
                    Keep
                  </button>
                  <button
                    type="button"
                    className={styles.danger}
                    aria-label={`Remove ${album.title} for good`}
                    onClick={() => {
                      setRemoving(null)
                      onRemove(album)
                    }}
                  >
                    Remove
                  </button>
                </span>
              ) : (
                <span key="ask" className={styles.confirm}>
                  {!isStillHere(album) && <em>Deleted</em>}
                  <button
                    type="button"
                    className={styles.remove}
                    aria-label={`Remove ${album.title} from this list`}
                    title="Remove from this list"
                    onClick={() => setRemoving(album.key)}
                  >
                    ×
                  </button>
                </span>
              )}
            </li>
          )
        })}
      </ul>
      <Pager page={shown} perPage={perPage} total={found.length} name="Albums" onTurn={setPage} />
    </details>
  )
}
