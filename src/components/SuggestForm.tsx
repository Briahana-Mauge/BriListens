import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth.ts'
import { contactEmail } from '../contact.ts'
import { db } from '../firebase.ts'
import { addSuggestion, albumKey, maxReasonLength, suggestionProblem, type PickedAlbum, type Suggestion } from '../suggestions.ts'
import { useUsername } from '../useUsername.ts'
import AlbumPicker from './AlbumPicker.tsx'
import buttons from './Button.module.css'
import form from './CommentForm.module.css'
import SignInButton from './SignInButton.tsx'
import UsernameForm from './UsernameForm.tsx'

interface Props {
  // Everything already suggested, so nobody sends the same one twice.
  suggestions: Suggestion[]
  // The ID of this album in my collection, if I have it.
  ownedId: (album: PickedAlbum) => string | undefined
  onSent: () => Promise<void>
}

export default function SuggestForm({ suggestions, ownedId, onSent }: Props) {
  const { user, loading, isOwner } = useAuth()
  const username = useUsername()
  const [album, setAlbum] = useState<PickedAlbum | null>(null)
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<ReactNode>('')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)
  // Starts the picker over after sending.
  const [round, setRound] = useState(0)

  // Anything in the way, in the order people can fix it.
  function whyNot(): ReactNode {
    if (!album) return 'Pick an album first.'
    const wrong = suggestionProblem(album, reason)
    if (wrong) return wrong
    const owned = ownedId(album)
    if (owned) {
      return (
        <>
          Great taste! Bri already has that one. <Link to={`/album/${owned}`}>See it in the collection</Link>
        </>
      )
    }
    if (!user) {
      return (
        <>
          You must <SignInButton label="sign in" className={buttons.link} /> to suggest an album.
        </>
      )
    }
    if (!username) return 'Pick a username first. The box for it is just below.'
    if (suggestions.some((item) => item.uid === user.uid && albumKey(item) === albumKey(album))) return 'You already suggested that one.'
    return null
  }

  async function send(event: FormEvent) {
    event.preventDefault()
    const wrong = whyNot()
    setProblem(wrong)
    setMessage('')
    if (wrong || !db || !user || !username || !album) return
    setSending(true)
    try {
      await addSuggestion(db, { album, uid: user.uid, username, reason, approved: isOwner })
      setAlbum(null)
      setReason('')
      setRound(round + 1)
      setMessage(isOwner ? 'Added!' : 'Thank you! Only you can see it until Bri approves it.')
      await onSent()
    } catch (caught) {
      // The rules said no, and the usual reason is the wait.
      setProblem(
        (caught as { code?: string }).code === 'permission-denied'
          ? 'Slow down! Try again in 30 seconds.'
          : 'That did not send. Try again.',
      )
    }
    setSending(false)
  }

  return (
    <>
      <AlbumPicker
        key={round}
        album={album}
        onChange={(picked) => {
          setAlbum(picked)
          setProblem('')
          setMessage('')
        }}
      />
      <form className={form.form} onSubmit={send} style={{ marginTop: 18 }}>
        <label>
          Why should Bri hear it? (optional)
          <textarea rows={2} maxLength={maxReasonLength} value={reason} onChange={(event) => setReason(event.target.value)} />
        </label>
        {problem && <div role="alert">{problem}</div>}
        <div className={form.actions}>
          <button className={`${buttons.silver} ${buttons.blue}`} disabled={sending}>
            {sending ? 'Sending...' : 'Suggest it'}
          </button>
          <small>Everyone can see suggestions and the username, never your real name or email.</small>
        </div>
      </form>
      {!loading && !user && (
        <p style={{ margin: '14px 0 0', fontSize: 14 }}>
          Don't want to sign in? Email your pick to{' '}
          <a href={`mailto:${contactEmail}?subject=${encodeURIComponent('An album for Bri')}`} style={{ color: '#1a48b0', fontWeight: 600 }}>
            {contactEmail}
          </a>
        </p>
      )}
      <p role="status" style={{ margin: message ? '12px 0 0' : 0, fontWeight: 600 }}>
        {message}
      </p>
      {user && username === null && (
        <div style={{ marginTop: 22 }}>
          <UsernameForm uid={user.uid} />
        </div>
      )}
    </>
  )
}
