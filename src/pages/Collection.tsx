import { collection, getDocsFromServer, limit, query } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { db } from '../firebase.ts'

// Temporary connection check. The real album grid arrives in Milestone 5.
export default function Collection() {
  const [status, setStatus] = useState(
    db ? 'Checking the database...' : 'Firebase is not configured.',
  )

  useEffect(() => {
    if (!db) return
    getDocsFromServer(query(collection(db, 'albums'), limit(1)))
      .then((snapshot) =>
        setStatus(snapshot.empty ? 'Connected. No albums yet.' : 'Connected.'),
      )
      .catch((error: { code?: string }) => {
        setStatus(
          error.code === 'permission-denied'
            ? 'Connected. The database rules do not allow reading yet.'
            : `Could not reach the database (${error.code ?? 'unknown error'}).`,
        )
      })
  }, [])

  return (
    <>
      <h1>BriListens</h1>
      <p role="status">{status}</p>
    </>
  )
}
