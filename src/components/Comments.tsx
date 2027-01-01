import { useCallback, useEffect, useState } from 'react'
import { noteComments } from '../albums.ts'
import { useAuth } from '../auth.ts'
import { addComment, deleteComment, editComment, getComments, type Comment } from '../comments.ts'
import { db } from '../firebase.ts'
import { useUsername } from '../useUsername.ts'
import { waitingChanged } from '../useWaitingCount.ts'
import buttons from './Button.module.css'
import CommentForm from './CommentForm.tsx'
import styles from './Comments.module.css'
import SignInButton from './SignInButton.tsx'
import UsernameForm from './UsernameForm.tsx'

interface Props {
  albumId: string
  // Tells the album page how many there are, for its link down to here.
  onCount: (count: number) => void
}

export default function Comments({ albumId, onCount }: Props) {
  const { user, loading, isOwner } = useAuth()
  const username = useUsername()
  const uid = user?.uid
  const [comments, setComments] = useState<Comment[] | null>(null)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')
  // What they typed before signing in, so it is still there after.
  const [draft, setDraft] = useState('')
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!db) return
    return getComments(db, albumId, uid).then(
      (found) => {
        setComments(found)
        if (db) noteComments(db, albumId, found.some((comment) => comment.approved)).catch(console.error)
        setError('')
      },
      (caught) => {
        console.error(caught)
        setError('Could not load the comments.')
      },
    )
  }, [albumId, uid])

  useEffect(() => {
    // Waits for sign-in, so people's own waiting comments come in the first time.
    if (!loading) load()
  }, [load, loading])

  async function post(text: string) {
    if (!db || !uid || !username) return
    await addComment(db, { albumId, uid, username, text, approved: isOwner })
    setDraft('')
    setMessage(isOwner ? 'Posted!' : 'Thank you! Only you can see it until Bri approves it.')
    await load()
  }

  async function saveEdit(id: string, text: string) {
    if (!db) return
    await editComment(db, id, text, isOwner)
    setEditing(null)
    setMessage(isOwner ? 'Changed.' : 'Changed. Only you can see it until Bri approves it again.')
    await load()
  }

  async function remove(id: string) {
    if (!db) return
    setDeleting(null)
    try {
      await deleteComment(db, id)
      setMessage('Comment deleted.')
      waitingChanged()
      await load()
    } catch {
      setMessage('Could not delete it. Try again.')
    }
  }

  const shownCount = comments?.filter((comment) => comment.approved).length ?? 0

  useEffect(() => onCount(shownCount), [onCount, shownCount])

  return (
    <section id="comments" tabIndex={-1} className={styles.comments}>
      <h2>Comments{shownCount > 0 && ` (${shownCount})`}</h2>
      {comments?.length === 0 && !error && <p className={styles.none}>No comments yet. Be the first!</p>}

      {user && username && (
        <CommentForm
          label={`Leave a comment as ${username}`}
          start={draft}
          button="Post comment"
          hint={isOwner ? undefined : 'Bri reads every comment before it shows up.'}
          onSave={post}
        />
      )}
      {user && username === null && <UsernameForm uid={user.uid} />}
      {!loading && !user && (
        <CommentForm
          label="Leave a comment"
          button="Post comment"
          hint="Your real name and email are never shown."
          blocked={
            <>
              You must <SignInButton label="sign in" className={buttons.link} /> to leave a comment.
            </>
          }
          onType={setDraft}
          onSave={post}
        />
      )}

      <p role="status" className={styles.message}>
        {message}
      </p>
      {error && <p role="alert">{error}</p>}
      {comments && comments.length > 0 && (
        <ul className={styles.list}>
          {comments.map((comment) => {
            const isMine = comment.uid === uid
            return (
              <li key={comment.id} className={comment.approved ? undefined : styles.waiting}>
                <p className={styles.who}>
                  <strong>{comment.username}</strong>
                  <span>
                    {comment.createdAt.toDate().toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })}
                  </span>
                  {!comment.approved && <span className={styles.pill}>Waiting for approval</span>}
                </p>
                {editing === comment.id ? (
                  <CommentForm
                    label="Edit your comment"
                    start={comment.text}
                    button="Save"
                    onSave={(text) => saveEdit(comment.id, text)}
                    onCancel={() => setEditing(null)}
                  />
                ) : (
                  <p className={styles.text}>{comment.text}</p>
                )}
                {(isMine || isOwner) && editing !== comment.id && (
                  <div className={styles.actions}>
                    {deleting === comment.id ? (
                      <span key="confirm">
                        Delete this comment?{' '}
                        <button type="button" autoFocus onClick={() => setDeleting(null)}>
                          Keep it
                        </button>{' '}
                        <button type="button" onClick={() => remove(comment.id)}>
                          Yes, delete
                        </button>
                      </span>
                    ) : (
                      <span key="actions">
                        {isMine && (
                          <button type="button" onClick={() => setEditing(comment.id)}>
                            Edit
                          </button>
                        )}{' '}
                        <button type="button" onClick={() => setDeleting(comment.id)}>
                          Delete
                        </button>
                      </span>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
