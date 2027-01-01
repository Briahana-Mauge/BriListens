import { doc, getDoc, serverTimestamp, writeBatch, type Firestore } from 'firebase/firestore'

// The name a visitor picked, or null if they have not picked one yet.
export async function getUsername(db: Firestore, uid: string): Promise<string | null> {
  const saved = await getDoc(doc(db, 'users', uid))
  return saved.exists() ? (saved.data().username as string) : null
}

// Saves a new username. Returns a message to show if it cannot be used, or null if it worked.
// The Firestore rules check all of this too. These messages are only here to be helpful.
export async function claimUsername(db: Firestore, uid: string, username: string): Promise<string | null> {
  if (username.length < 3 || username.length > 20) return 'Use 3 to 20 characters.'
  if (!/^[A-Za-z0-9_]+$/.test(username)) return 'Use only letters, numbers, and underscores.'

  // Names are the same whatever the capitals, so "DJ_Kay" blocks "dj_kay".
  const nameRef = doc(db, 'usernames', username.toLowerCase())
  if ((await getDoc(nameRef)).exists()) return 'Someone already has that username.'

  // Both are saved together, or neither is.
  const batch = writeBatch(db)
  batch.set(doc(db, 'users', uid), { username, createdAt: serverTimestamp() })
  batch.set(nameRef, { uid, createdAt: serverTimestamp() })
  try {
    await batch.commit()
    return null
  } catch (caught) {
    // Reserved names, such as "Bri", or someone took it a moment ago.
    if ((caught as { code?: string }).code === 'permission-denied') return "That username isn't available. Try another one."
    throw caught
  }
}
