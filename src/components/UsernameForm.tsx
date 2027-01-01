import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { db } from '../firebase.ts'
import { claimUsername } from '../usernames.ts'
import { setUsername } from '../useUsername.ts'
import buttons from './Button.module.css'
import styles from './CommentForm.module.css'

// Shown once, before someone's first comment or suggestion.
export default function UsernameForm({ uid }: { uid: string }) {
  const [name, setName] = useState('')
  const [problem, setProblem] = useState('')
  const [saving, setSaving] = useState(false)

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!db) return
    setSaving(true)
    setProblem('')
    try {
      const found = await claimUsername(db, uid, name.trim())
      if (found) setProblem(found)
      else setUsername(uid, name.trim())
    } catch {
      setProblem('Could not save that. Try again.')
    }
    setSaving(false)
  }

  return (
    <form className={styles.form} onSubmit={save}>
      <h3>First, pick a username</h3>
      <p>
        This is what people will see next to your comments and suggestions. Your real name and email are never shown.{' '}
        <Link to="/privacy">How I keep your info safe</Link>
      </p>
      <label>
        Username
        <input
          required
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={20}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <small>3 to 20 letters, numbers, or underscores. You can't change it later.</small>
      {problem && <p role="alert">{problem}</p>}
      <div className={styles.actions}>
        <button className={`${buttons.silver} ${buttons.blue}`} disabled={saving}>
          {saving ? 'Saving...' : 'Save username'}
        </button>
      </div>
    </form>
  )
}
