import { useState, type FormEvent } from 'react'
import { contactEmail } from '../contact.ts'
import { maxMessageLength, messageProblem, sendMessage } from '../messages.ts'
import buttons from './Button.module.css'
import form from './CommentForm.module.css'
import styles from './MessageForm.module.css'

interface Props {
  // What it is about. With more than one, people pick.
  topics: string[]
  label: string
  button: string
}

// Goes to my email. Nobody has to sign in.
export default function MessageForm({ topics, label, button }: Props) {
  const [topic, setTopic] = useState(topics[0])
  const [message, setMessage] = useState('')
  const [email, setEmail] = useState('')
  const [trap, setTrap] = useState('')
  const [problem, setProblem] = useState('')
  const [sending, setSending] = useState(false)
  const [sent, setSent] = useState(false)

  async function send(event: FormEvent) {
    event.preventDefault()
    setSent(false)
    const all = { topic, message, email, trap }
    const wrong = messageProblem(all)
    setProblem(wrong ?? '')
    if (wrong) return
    setSending(true)
    try {
      await sendMessage(all)
      setMessage('')
      setSent(true)
    } catch (caught) {
      console.error(caught)
      setProblem(`That did not send. Try again, or email ${contactEmail}.`)
    }
    setSending(false)
  }

  return (
    // The checks above explain what is wrong, in place of the browser's own.
    <form className={`${form.form} ${styles.fields}`} onSubmit={send} noValidate>
      {topics.length > 1 && (
        <label>
          What's it about?
          <select value={topic} onChange={(event) => setTopic(event.target.value)}>
            {topics.map((one) => (
              <option key={one}>{one}</option>
            ))}
          </select>
        </label>
      )}
      <label>
        {label}
        <textarea rows={4} maxLength={maxMessageLength} value={message} onChange={(event) => setMessage(event.target.value)} />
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
  )
}
