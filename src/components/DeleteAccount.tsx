import { useState } from 'react'
import { deleteEverything } from '../account.ts'
import { confirmWithGoogle, deleteSignIn, useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import { forgetUsername } from '../useUsername.ts'
import buttons from './Button.module.css'
import styles from './DeleteAccount.module.css'
import SignInButton from './SignInButton.tsx'

// Lets visitors delete their account and everything in it, without having to ask me.
export default function DeleteAccount() {
  const { user, loading, isOwner } = useAuth()
  const [step, setStep] = useState<'start' | 'asking' | 'deleting' | 'done'>('start')
  const [error, setError] = useState('')

  async function deleteAll() {
    if (!db || !user) return
    setError('')
    try {
      await confirmWithGoogle()
    } catch (caught) {
      const code = (caught as { code?: string }).code
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') return
      setError(
        code === 'auth/popup-blocked'
          ? 'Your browser blocked the Google window. Allow pop-ups and try again.'
          : code === 'auth/user-mismatch'
            ? 'That was a different Google account. Pick the one you signed in with.'
            : 'Could not check with Google. Nothing was deleted. Try again.',
      )
      return
    }
    setStep('deleting')
    try {
      await deleteEverything(db, user.uid)
      forgetUsername()
      // Last, because nothing else can be deleted once they are signed out.
      await deleteSignIn()
      setStep('done')
    } catch (caught) {
      console.error(caught)
      setError("Something went wrong, and not everything was deleted. Try again, and it'll finish the rest.")
      setStep('asking')
    }
  }

  if (step === 'done') {
    return (
      <p role="status" className={styles.done}>
        Your account and everything in it is gone. Thanks for listening with me!
      </p>
    )
  }
  if (loading) return null
  if (!user) {
    return (
      <p>
        To delete your account, <SignInButton label="sign in" className={buttons.link} /> first. A delete button will show
        up here.
      </p>
    )
  }
  // Deleting one of my accounts would lock me out of Admin.
  if (isOwner) return <p>You're signed in as the owner, so there's no delete button here. Visitors see one.</p>

  return (
    <div className={styles.box}>
      {step === 'start' ? (
        <button key="start" type="button" className={buttons.silver} onClick={() => setStep('asking')}>
          Delete my account
        </button>
      ) : (
        <div role="group" aria-label="Delete your account?">
          <p>
            <strong>Delete your account for good?</strong> This deletes your username, ratings, comments, suggestions, and
            sign-in record. I only keep the names of albums you suggested, not that they came from you. It can't be undone. Google will ask you to sign in once more, to make sure it's you.
          </p>
          <div className={styles.buttons}>
            {/* First, and focused, so pressing Enter twice is safe. */}
            <button
              key="keep"
              type="button"
              autoFocus
              className={buttons.silver}
              disabled={step === 'deleting'}
              onClick={() => {
                setStep('start')
                setError('')
              }}
            >
              Keep my account
            </button>
            <button type="button" className={`${buttons.silver} ${styles.delete}`} disabled={step === 'deleting'} onClick={deleteAll}>
              {step === 'deleting' ? 'Deleting...' : 'Yes, delete everything'}
            </button>
          </div>
          {step === 'deleting' && <p role="status">This can take up to a minute. Please keep this page open.</p>}
        </div>
      )}
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
    </div>
  )
}
