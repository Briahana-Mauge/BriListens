import { useEffect, useState } from 'react'
import { countWaitingComments } from './comments.ts'
import { db } from './firebase.ts'
import { countWaitingSuggestions } from './suggestions.ts'

const changed = new EventTarget()

// Call this after approving or deleting, so the number in the menu keeps up.
export function waitingChanged() {
  changed.dispatchEvent(new Event('change'))
}

const none = { comments: 0, suggestions: 0 }

// How many comments and suggestions are waiting for me. Zero for everyone else, who cannot ask.
export function useWaitingCounts(isOwner: boolean) {
  const [counts, setCounts] = useState(none)

  useEffect(() => {
    if (!db || !isOwner) return
    const store = db
    const load = () => 
      Promise.all([countWaitingComments(store), countWaitingSuggestions(store)]).then(
        ([comments, suggestions]) => setCounts({ comments, suggestions }),
        console.error,
      )
    load()
    changed.addEventListener('change', load)
    return () => changed.removeEventListener('change', load)
  }, [isOwner])

  return isOwner ? counts : none
}
