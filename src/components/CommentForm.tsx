import { useState, type FormEvent, type ReactNode } from 'react'
import { commentProblem, maxCommentLength } from '../comments.ts'
import buttons from './Button.module.css'
import styles from './CommentForm.module.css'

interface Props {
  label: string
  // What is in the box to begin with, when editing.
  start?: string
  button: string
  hint?: string
  // Shown in place of sending, for people who still have to sign in.
  blocked?: ReactNode
  onType?: (text: string) => void
  onSave: (text: string) => Promise<void>
  onCancel?: () => void
}

export default function CommentForm({ label, start = '', button, hint, blocked, onType, onSave, onCancel }: Props) {
  const [text, setText] = useState(start)
  const [problem, setProblem] = useState<ReactNode>('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (blocked) {
      setProblem(blocked)
      return
    }
    const found = commentProblem(text)
    setProblem(found ?? '')
    if (found) return
    setSaving(true)
    try {
      await onSave(text)
      setText('')
    } catch (caught) {
      // The rules said no, and the usual reason is the wait.
      setProblem(
        (caught as { code?: string }).code === 'permission-denied'
          ? 'Hang on! You can post once a minute. Your words are still here, so try again in a bit.'
          : 'That did not send. Your words are still here, so try again.',
      )
    }
    setSaving(false)
  }

  return (
    <form className={styles.form} onSubmit={save}>
      <label>
        {label}
        <textarea
          rows={3}
          maxLength={maxCommentLength}
          value={text}
          onChange={(event) => {
            setText(event.target.value)
            onType?.(event.target.value)
          }}
        />
      </label>
      {problem && <div role="alert">{problem}</div>}
      <div className={styles.actions}>
        <button className={`${buttons.silver} ${buttons.blue}`} disabled={saving}>
          {saving ? 'Sending...' : button}
        </button>
        {onCancel && (
          <button type="button" className={buttons.silver} onClick={onCancel}>
            Cancel
          </button>
        )}
        {hint && <small>{hint}</small>}
      </div>
    </form>
  )
}
