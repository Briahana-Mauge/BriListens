import { useState } from 'react'
import { signInWithGoogle } from '../auth.ts'
import buttons from './Button.module.css'

interface Props {
  label?: string
  // Looks like the silver button unless this says otherwise.
  className?: string
}

export default function SignInButton({ label = 'Sign in with Google', className = buttons.silver }: Props) {
  const [error, setError] = useState('')

  async function signIn() {
    setError('')
    try {
      await signInWithGoogle()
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
    <>
      <button type="button" className={className} onClick={signIn}>
        {label}
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
