import { useState } from 'react'
import { Link, useLocation } from 'react-router'
import { signOutUser, useAuth } from '../auth.ts'
import { auth } from '../firebase.ts'
import styles from './AccountControls.module.css'
import { useUsername } from '../useUsername.ts'
import buttons from './Button.module.css'
import SignInButton from './SignInButton.tsx'

// Shown before "Sign in". Shuffled once per visit, then each new page shows the next one.
const invitations = [
  'Got an opinion?',
  'Love it or hate it?',
  'Join the conversation.',
  'Be a music critic.',
  'Have your say.',
]
  .map((words) => ({ words, order: Math.random() }))
  .sort((a, b) => a.order - b.order)
  .map(({ words }) => words)

export default function AccountControls() {
  const { pathname } = useLocation()
  const [shown, setShown] = useState({ pathname, turn: 0 })
  if (shown.pathname !== pathname) setShown({ pathname, turn: shown.turn + 1 })
  const { user, loading, isOwner } = useAuth()
  const username = useUsername()
  const [error, setError] = useState('')

  if (!auth || loading) return null

  async function signOut() {
    setError('')
    try {
      await signOutUser()
    } catch {
      setError('Could not sign out. Try again.')
    }
  }

  return (
    <div className={styles.account}>
      {user ? (
        <>
          <span>Signed in as {username ?? user.displayName ?? user.email}</span>
          {/* Their lists, and where they can delete the account. I don't need either one. */}
          {!isOwner && (
            <>
              <Link to="/my-cds" className={buttons.link}>
                My CDs
              </Link>
              <Link to="/account" className={buttons.link}>
                Account
              </Link>
            </>
          )}
          <button type="button" className={buttons.silver} onClick={signOut}>
            Sign out
          </button>
          {error && <p role="alert">{error}</p>}
        </>
      ) : (
        // The same sign-in for everyone. My accounts also get the Admin button.
        <div className={styles.signIn}>
          {invitations[shown.turn % invitations.length]} <SignInButton label="Sign in" className={buttons.link} />
        </div>
      )}
    </div>
  )
}
