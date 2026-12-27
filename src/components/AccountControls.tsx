import { useState } from 'react'
import { signInWithGoogle, signOutUser, useAuth } from '../auth.ts'
import { auth } from '../firebase.ts'
import styles from './AccountControls.module.css'
import buttons from './Button.module.css'

export default function AccountControls() {
  const { user, loading } = useAuth()
  const [error, setError] = useState('')

  if (!auth || loading) return null

  async function run(action: () => Promise<void>) {
    setError('')
    try {
      await action()
    } catch (caught) {
      const code = (caught as { code?: string }).code ?? 'unknown error'
      // Closing the Google window is not a failure worth reporting.
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      setError(
        code === 'auth/popup-blocked'
          ? 'Your browser blocked the sign-in window. Allow pop-ups and try again.'
          : `Something went wrong (${code}).`,
      )
    }
  }

  return (
    <div className={styles.account}>
      {user ? (
        <>
          <span>Signed in as {user.displayName ?? user.email}</span>
          <button type="button" className={buttons.silver} onClick={() => run(signOutUser)}>
            Sign out
          </button>
        </>
      ) : (
        <button type="button" className={buttons.silver} onClick={() => run(signInWithGoogle)}>
          Sign in with Google
        </button>
      )}
      {error && <p role="alert">{error}</p>}
    </div>
  )
}
