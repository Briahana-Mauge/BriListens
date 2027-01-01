import type { Firestore } from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { forgetAlbums, listAlbums } from '../albums.ts'
import { approveComment, deleteComment, getWaitingComments, removePerson, type Comment } from '../comments.ts'
import { waitingChanged } from '../useWaitingCount.ts'
import Panel from './Panel.tsx'
import styles from './WaitingComments.module.css'

// Comments only I can see until I approve them. Oldest first, so nobody waits too long.
export default function WaitingComments({ db }: { db: Firestore }) {
  const [waiting, setWaiting] = useState<Comment[] | null>(null)
  const [titles, setTitles] = useState(new Map<string, string>())
  const [removing, setRemoving] = useState<string | null>(null)
  const [message, setMessage] = useState('')

  const load = useCallback(
    () => getWaitingComments(db).then(setWaiting, () => setMessage('Could not load the waiting comments.')),
    [db],
  )

  useEffect(() => {
    load()
    listAlbums(db).then((albums) => setTitles(new Map(albums.map((album) => [album.id, album.title]))), console.error)
  }, [db, load])

  async function run(action: Promise<void>, done: string) {
    setMessage('')
    setRemoving(null)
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

  return (
    <>
      <p role="status" className={styles.message}>
        {message}
      </p>
      {waiting?.length === 0 && <p>You're all caught up! No comments are waiting.</p>}
      {waiting && waiting.length > 0 && (
        <Panel title={`Comments waiting for you (${waiting.length})`}>
          <ul className={styles.list}>
            {waiting.map((comment) => (
              <li key={comment.id}>
                <p className={styles.who}>
                  <strong>{comment.username}</strong> on{' '}
                  <Link to={`/album/${comment.albumId}`}>{titles.get(comment.albumId) ?? 'an album'}</Link>
                </p>
                <p className={styles.text}>{comment.text}</p>
                {removing === comment.id ? (
                  <div key="confirm" className={styles.actions}>
                    <span>Remove the name {comment.username} and delete everything they have posted?</span>
                    <button type="button" autoFocus onClick={() => setRemoving(null)}>
                      Keep them
                    </button>
                    <button
                      type="button"
                      className={styles.danger}
                      onClick={() => run(removePerson(db, comment.uid, comment.username), `Removed ${comment.username}. They can pick a new name.`)}
                    >
                      Yes, remove
                    </button>
                  </div>
                ) : (
                  <div key="actions" className={styles.actions}>
                    <button type="button" className={styles.approve} onClick={() => run(approveComment(db, comment), 'Approved! Everyone can see it now.')}>
                      Approve
                    </button>
                    <button type="button" className={styles.danger} onClick={() => run(deleteComment(db, comment.id), 'Deleted.')}>
                      Delete
                    </button>
                    <button type="button" onClick={() => setRemoving(comment.id)}>
                      Remove username
                    </button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        </Panel>
      )}
    </>
  )
}
