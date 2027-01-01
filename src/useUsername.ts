import { useEffect, useSyncExternalStore } from 'react'
import { useAuth } from './auth.ts'
import { db } from './firebase.ts'
import { getUsername } from './usernames.ts'

// Shared by the header and the comments, so picking a name updates both.
// Undefined while loading, and null when they have not picked one yet.
let current: { uid: string; username: string | null | undefined } | null = null
const listeners = new Set<() => void>()

function set(next: typeof current) {
  current = next
  listeners.forEach((listener) => listener())
}
function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setUsername(uid: string, username: string) {
  set({ uid, username })
}

export function forgetUsername() {
  set(null)
}

export function useUsername(): string | null | undefined {
  const uid = useAuth().user?.uid
  const saved = useSyncExternalStore(subscribe, () => current)

  useEffect(() => {
    if (!db || !uid || current?.uid === uid) return
    set({ uid, username: undefined })
    getUsername(db, uid).then(
      (username) => set({ uid, username }),
      // Forget it, so the next page tries again.
      () => set(null),
    )
  }, [uid])

  return uid && saved?.uid === uid ? saved.username : undefined
}
