import { useEffect, useState } from 'react'
import { countWaitingComments } from './comments.ts'
import { db } from './firebase.ts'

const changed = new EventTarget()

// Call this after approving or deleting, so the number in the menu keeps up.
export function waitingChanged() {
  changed.dispatchEvent(new Event('change'))
}

// How many comments are waiting for me. Zero for everyone else, who cannot ask.
export function useWaitingCount(isOwner: boolean) {
  const [count, setCount] = useState(0)

  useEffect(() => {
    if (!db || !isOwner) return
    const store = db
    const load = () => countWaitingComments(store).then(setCount, console.error)
    load()
    changed.addEventListener('change', load)
    return () => changed.removeEventListener('change', load)
  }, [isOwner])

  return isOwner ? count : 0
}
