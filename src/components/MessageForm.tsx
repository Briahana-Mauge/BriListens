import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router'
import { contactEmail } from '../contact.ts'
import { maxMessageLength, messageProblem, sendMessage } from '../messages.ts'
import type { PickedAlbum } from '../suggestions.ts'
import AlbumPicker from './AlbumPicker.tsx'
import buttons from './Button.module.css'
import form from './CommentForm.module.css'
import styles from './MessageForm.module.css'

interface Props {
  // What it is about. With more than one, people pick.
  topics: string[]
  label: string
  button: string
  // The topic that asks for an album, like the Suggest page does.
  cdTopic?: string
  // The ID of an album in my collection, if I have it.
  ownedId?: (album: PickedAlbum) => string | undefined
}

// Goes to my email. Nobody has to sign in.
export default function MessageForm({ topics, label, button, cdTopic, ownedId }: Props) {
  const [topic, setTopic] = useState(topics[0])
  const [album, setAlbum] = useState<PickedAlbum | null>(null)
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [problem, setProblem] = useState<ReactNode>('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)
  // Starts the picker over after sending.
  const [round, setRound] = useState(0)
  const isCd = topic === cdTopic

  async function send(event: FormEvent) {
    event.preventDefault()
    setSent(false)
    const all = { topic, message, email, trap, album: isCd ? album : undefined }
    const wrong = messageProblem(all)
    const owned = isCd && album && !wrong && ownedId?.(album)
    setProblem(
      owned ? (
        <>
          Great taste! I already have that one. <Link to={`/album/${owned}`}>See it in the collection</Link>
        </>
      ) : (
        wrong
      ),
    )
    if (wrong || owned) return
    setSending(true)
    try {
      await sendMessage(all)
      setMessage('')
      setAlbum(null)
      setRound(round + 1)
      setSent(true)
    } catch (caught) {
      console.error(caught)
      setProblem(`That did not send. Try again, or email ${contactEmail}.`)
    }
    setSending(false)
  }

  return (
    <div className={styles.whole}>
      {topics.length > 1 && (
        <div className={`${form.form} ${styles.fields}`}>
          <label>
            What's it about?
            <select
              value={topic}
              onChange={(event) => {
                setTopic(event.target.value)
                setProblem('')
                setSent(false)
              }}
            >
              {topics.map((one) => (
                <option key={one}>{one}</option>
              ))}
            </select>
          </label>
        </div>
      )}
      {/* Its search is a form of its own, so it can't go inside the one below. */}
      {isCd && (
        <div className={styles.album}>
          <AlbumPicker
            key={round}
            album={album}
            onChange={(picked) => {
              setAlbum(picked)
              setProblem('')
              setSent(false)
            }}
          />
        </div>
      )}
      {/* The checks above explain what is wrong, in place of the browser's own. */}
      <form className={`${form.form} ${styles.fields}`} onSubmit={send} noValidate>
        <label>
          {isCd ? 'Why should I hear it or get it? (optional)' : label}
          <textarea rows={isCd ? 2 : 4} maxLength={maxMessageLength} value={message} onChange={(event) => setMessage(event.target.value)} />
        </label>
        <label>
          Your email, if you'd like an answer (optional)
          <input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
        </label>
        <label className={styles.trap} aria-hidden="true">
          Leave this empty
          <input tabIndex={-1} autoComplete="off" value={trap} onChange={(event) => setTrap(event.target.value)} />
        </label>
        {problem && <div role="alert">{problem}</div>}
        <div className={form.actions}>
          <button className={`${buttons.silver} ${buttons.blue}`} disabled={sending}>
            {sending ? 'Sending...' : button}
          </button>
          <span role="status" className={styles.sent}>
            {sent && 'Sent! Thank you.'}
          </span>
        </div>
      </form>
    </div>
  )
}
