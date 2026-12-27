import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, signOut, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { auth } from './firebase.ts'

// Only decides which screens are shown. The Firestore rules do the real protection.
// Comma-separated, one ID per owner account.
const ownerUids = (import.meta.env.VITE_OWNER_UID ?? '')
  .split(',')
  .map((uid) => uid.trim())
  .filter(Boolean)

export function useAuth() {
  const [user, setUser] = useState<User | null>(auth?.currentUser ?? null)
  const [loading, setLoading] = useState(Boolean(auth))

  useEffect(() => {
    if (!auth) return
    return onAuthStateChanged(auth, (next) => {
      setUser(next)
      setLoading(false)
    })
  }, [])

  return { user, loading, isOwner: user !== null && ownerUids.includes(user.uid) }
}

export async function signInWithGoogle() {
  if (auth) await signInWithPopup(auth, new GoogleAuthProvider())
}

export async function signOutUser() {
  if (auth) await signOut(auth)
}
