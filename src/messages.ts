export const maxMessageLength = 2000

export interface Message {
  topic: string
  message: string
  // Only when they want an answer. It becomes the address I reply to.
  email: string
  // Nobody can see this box, so only a robot fills it in.
  trap: string
}

// What to fix first, or null when it can be sent.
export function messageProblem({ message, email }: Message): string | null {
  if (!message.trim()) return 'Write something first.'
  if (message.length > maxMessageLength) return `Keep it under ${maxMessageLength.toLocaleString('en-US')} characters.`
  if (email.trim() && !/^\S+@\S+\.\S+$/.test(email.trim())) return "That email doesn't look right. Fix it, or leave it out."
  return null
}

// The form's ID at formspree.io. Not a secret: all it can do is send me a message.
const formId = 'mnpvyqnr'

// Formspree uses `subject` for the email, ignores anything with `_gotcha` filled in, and sends my replies to `email`.
export function messageFields({ topic, message, email, trap }: Message) {
  return {
    subject: `BriListens: ${topic}`,
    topic,
    message: message.trim(),
    // An empty one would look like a mistake.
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
