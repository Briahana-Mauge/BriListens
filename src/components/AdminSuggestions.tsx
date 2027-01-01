import type { Firestore } from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import { forgetAlbums } from '../albums.ts'
import { removePerson } from '../comments.ts'
import {
  approveSuggestion,
  albumKey,
  deleteSuggestion,
  getHistory,
  getSuggestions,
  getWaitingSuggestions,
  groupByAlbum,
  removeFromHistory,
  setAlbumStatus,
  statusNames,
  type PastAlbum,
  type Suggestion,
  type SuggestionStatus,
} from '../suggestions.ts'
import { waitingChanged } from '../useWaitingCount.ts'
import styles from './AdminSuggestions.module.css'
import FlatCover from './FlatCover.tsx'
import LabelKey from './LabelKey.tsx'
import Pager from './Pager.tsx'
import Panel from './Panel.tsx'
import SuggestionHistory from './SuggestionHistory.tsx'
import waitingStyles from './WaitingComments.module.css'

const perPage = 12

// Suggestions waiting for me, and under those, a status for each one I approved.
export default function AdminSuggestions({ db }: { db: Firestore }) {
  const [waiting, setWaiting] = useState<Suggestion[] | null>(null)
  const [approved, setApproved] = useState<Suggestion[]>([])
  const [page, setPage] = useState(0)
  const [history, setHistory] = useState<PastAlbum[]>([])
  const [removing, setRemoving] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(
    () =>
      Promise.all([
        getWaitingSuggestions(db),
        getSuggestions(db),
        // The rest of the page still works without it.
        getHistory(db).catch((caught) => {
          console.error(caught)
          return []
        }),
      ]).then(
        ([newWaiting, newApproved, newHistory]) => {
          setWaiting(newWaiting)
          setApproved(newApproved)
          setHistory(newHistory)
        },
        (caught) => {
          console.error(caught)
          setMessage('Could not load the suggestions.')
        },
      ),
    [db],
  )

  useEffect(() => {
    load()
  }, [load])

  async function run(action: Promise<void>, done: string) {
    setMessage('')
    setRemoving(null)
    setDeleting(null)
    try {
      await action
      setMessage(done)
      waitingChanged()
      // The icons on the collection page may have changed.
      forgetAlbums(db)
      await load()
    } catch {
      setMessage('That did not work. Try again.')
    }
  }

  const albums = groupByAlbum(approved)
  // Deleting the only album on the last page goes back one.
  const shownPage = Math.min(page, Math.max(Math.ceil(albums.length / perPage) - 1, 0))
  const stillHere = new Set([...approved, ...(waiting ?? [])].map(albumKey))

  return (
    <>
      <p role="status" className={waitingStyles.message}>
        {message}
      </p>
      {waiting?.length === 0 && <p>You're all caught up! No suggestions are waiting.</p>}
      {waiting && waiting.length > 0 && (
        <Panel title={`Suggestions waiting for you (${waiting.length})`}>
          <ul className={waitingStyles.list}>
            {waiting.map((item) => (
              <li key={item.id} className={styles.row}>
                <FlatCover album={item} size={72} />
                <div>
                  <p className={waitingStyles.who}>
                    <strong>{item.title}</strong> by {item.artist}
                  </p>
                  <p className={styles.from}>From {item.username}</p>
                  {item.reason && <p className={waitingStyles.text}>{item.reason}</p>}
                  {removing === item.id ? (
                    <div key="confirm" className={waitingStyles.actions}>
                      <span>Remove the name {item.username} and delete everything they have posted?</span>
                      <button type="button" autoFocus onClick={() => setRemoving(null)}>
                        Keep them
                      </button>
                      <button
                        type="button"
                        className={waitingStyles.danger}
                        onClick={() => run(removePerson(db, item.uid, item.username), `Removed ${item.username}. They can pick a new name.`)}
                      >
                        Yes, remove
                      </button>
                    </div>
                  ) : (
                    <div key="actions" className={waitingStyles.actions}>
                      <button
                        type="button"
                        className={waitingStyles.approve}
                        onClick={() => run(approveSuggestion(db, item.id), 'Approved! Everyone can see it now.')}
                      >
                        Approve
                      </button>
                      <button type="button" className={waitingStyles.danger} onClick={() => run(deleteSuggestion(db, item.id), 'Deleted.')}>
                        Delete
                      </button>
                      <button type="button" onClick={() => setRemoving(item.id)}>
                        Remove username
                      </button>
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </Panel>
      )}
      {albums.length > 0 && (
        <Panel title={`Suggested albums (${albums.length})`}>
          <div className={styles.key}>
            <LabelKey forAdmin />
          </div>
          <ul className={`${waitingStyles.list} ${styles.columns}`}>
            {albums.slice(shownPage * perPage, (shownPage + 1) * perPage).map((album) => (
              <li key={album.key} className={styles.row}>
                <FlatCover album={album} size={56} />
                <div>
                  <label>
                    {album.title}
                    <small>{album.artist}</small>
                    <select
                      value={album.status}
                      onChange={(event) =>
                        run(setAlbumStatus(db, album, event.target.value as SuggestionStatus), `Saved ${album.title}.`)
                      }
                    >
                      {Object.entries(statusNames).map(([status, name]) => (
                        <option key={status} value={status}>
                          {status === 'secondListen' ? `Passed (shows as "${name}")` : name}
                        </option>
                      ))}
                    </select>
                  </label>
                  {/* One at a time, so I can take out one person's without losing the rest. */}
                  <details className={styles.people}>
                    <summary>From {album.from.length > 1 ? `${album.from.length} people` : album.from[0].username}</summary>
                    <ul>
                      {album.from.map((item) => (
                        <li key={item.id}>
                          <strong>{item.username}</strong>
                          {item.reason && <p>{item.reason}</p>}
                          {deleting === item.id ? (
                            <div key="confirm" className={waitingStyles.actions}>
                              <span>Delete this suggestion?</span>
                              <button type="button" autoFocus onClick={() => setDeleting(null)}>
                                Keep it
                              </button>
                              <button
                                type="button"
                                className={waitingStyles.danger}
                                onClick={() => run(deleteSuggestion(db, item.id), `Deleted ${item.username}'s suggestion.`)}
                              >
                                Yes, delete
                              </button>
                            </div>
                          ) : (
                            <div key="ask" className={waitingStyles.actions}>
                              <button type="button" className={waitingStyles.danger} onClick={() => setDeleting(item.id)}>
                                Delete
                              </button>
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
                  </details>
                </div>
              </li>
            ))}
          </ul>
          <Pager page={shownPage} perPage={perPage} total={albums.length} name="Albums" onTurn={setPage} />
        </Panel>
      )}
      {history.length > 0 && (
        <SuggestionHistory
          history={history}
          isStillHere={(album) => stillHere.has(album.key)}
          onRemove={(album) => run(removeFromHistory(db, album), `Removed ${album.title} from the history.`)}
        />
      )}
    </>
  )
}
