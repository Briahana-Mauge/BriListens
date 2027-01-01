import { deleteUser, GoogleAuthProvider, onAuthStateChanged, reauthenticateWithPopup, signInWithPopup, signOut, type User } from 'firebase/auth'
import { useEffect, useState } from 'react'
import { checkOwnerWith } from './albums.ts'
import { auth } from './firebase.ts'

// Only decides which screens are shown. The Firestore rules do the real protection.
// Comma-separated, one ID per owner account.
const ownerUids = (import.meta.env.VITE_OWNER_UID ?? '')
  .split(',')
  .map((uid) => uid.trim())
  .filter(Boolean)

const isOwnerId = (user: User | null) => user !== null && ownerUids.includes(user.uid)

// Waits for sign-in to finish loading, so my private CDs come in the first time.
checkOwnerWith(async () => {
  await auth?.authStateReady()
  return isOwnerId(auth?.currentUser ?? null)
})

if (auth) {
  // When I sign in or out, the page starts over. My private CDs show up right away, and none
  // of them are left on the screen after.
  let wasOwner: boolean | undefined
  onAuthStateChanged(auth, (user) => {
    const isOwner = isOwnerId(user)
    if (wasOwner !== undefined && wasOwner !== isOwner) window.location.reload()
    wasOwner = isOwner
  })
}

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

  return { user, loading, isOwner: isOwnerId(user) }
}

export async function signInWithGoogle() {
  if (auth) await signInWithPopup(auth, new GoogleAuthProvider())
}

export async function signOutUser() {
  if (auth) await signOut(auth)
}

// Firebase only deletes an account soon after signing in, so this asks Google again. It also
// makes sure it is really them, and not someone else using their computer.
export async function confirmWithGoogle() {
  if (auth?.currentUser) await reauthenticateWithPopup(auth.currentUser, new GoogleAuthProvider())
}

export async function deleteSignIn() {
  if (auth?.currentUser) await deleteUser(auth.currentUser)
}
