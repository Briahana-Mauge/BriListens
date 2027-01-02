import { suggestionProblem, type PickedAlbum } from './suggestions.ts'

export const maxMessageLength = 2000

export interface Message {
  topic: string
  // Why I should hear it, when it is about a CD, and then it can be empty.
  message: string
  // Only when it is about a CD. Null until they pick one.
  album?: PickedAlbum | null
  // Only when they want an answer. It becomes the address I reply to.
  email: string
  // Nobody can see this box, so only a robot fills it in.
  trap: string
}

// What to fix first, or null when it can be sent.
export function messageProblem({ message, album, email }: Message): string | null {
  if (album === null) return 'Pick an album first.'
  const wrong = album && suggestionProblem(album, '')
  if (wrong) return wrong
  if (!album && !message.trim()) return 'Write something first.'
  if (message.length > maxMessageLength) return `Keep it under ${maxMessageLength.toLocaleString('en-US')} characters.`
  if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return "That email doesn't look right. Fix it, or leave it out."
  return null
}

// The form's ID at formspree.io. Not a secret: all it can do is send me a message.
const formId = 'mnpvyqnr'

// Formspree uses `subject` for the email, ignores anything with `_gotcha` filled in, and sends my replies to `email`.
export function messageFields({ topic, message, album, email, trap }: Message) {
  return {
    subject: album ? `BriListens: Add ${album.title.trim()} by ${album.artist.trim()}` : `BriListens: ${topic}`,
    topic,
    ...(album && { album: album.title.trim(), artist: album.artist.trim() }),
    ...(album?.itunesCollectionId && { listen: `https://music.apple.com/us/album/${album.itunesCollectionId}` }),
    // Empty ones would look like a mistake.
    ...(message.trim() && { message: message.trim() }),
    ...(email.trim() && { email: email.trim() }),
    _gotcha: trap,
  }
}

// Formspree emails it to me. Nothing is saved in the database.
export async function sendMessage(message: Message) {
  if (!formId) throw new Error('Add the Formspree form ID to src/messages.ts')
  const response = await fetch(`https://formspree.io/f/${formId}`, {
    method: 'POST',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify(messageFields(message)),
  })
  if (!response.ok) throw new Error(`Formspree said ${response.status}`)
}
