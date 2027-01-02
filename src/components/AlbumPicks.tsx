import { useEffect, useState, type ReactNode } from 'react'
import { useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import { afterPick, getPicks, pickAlbum, pickKinds, type PickCounts, type PickKind, type Picks } from '../picks.ts'
import styles from './AlbumPicks.module.css'
import buttons from './Button.module.css'
import SignInButton from './SignInButton.tsx'

const names: Record<PickKind, string> = { favorite: 'Favorite', own: 'I own it too', want: 'I want it' }
const icons: Record<PickKind, ReactNode> = {
  favorite: <path data-fill d="M12 20s-7.5-4.6-7.5-10A4.2 4.2 0 0 1 12 7.4 4.2 4.2 0 0 1 19.5 10C19.5 15.4 12 20 12 20z" />,
  own: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  want: <path data-fill d="M6 3.5h12v17l-6-4.6-6 4.6z" />,
}

interface Props {
  albumId: string
  upc?: string
  // Everyone's totals, shown under "What visitors say". Null while they load.
  counts: PickCounts | null
  onCounts: (counts: PickCounts) => void
  // Their rating, in the same row as the buttons, and what to say about it.
  crowns?: ReactNode
  note?: ReactNode
}

// Buttons for a visitor to say what this CD is to them. I don't get them, because I own all of these.
export default function AlbumPicks({ albumId, upc, counts, onCounts, crowns, note }: Props) {
  const { user, loading } = useAuth()
  const [picks, setPicks] = useState<Picks | null>(null)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [mustSignIn, setMustSignIn] = useState(false)
  const [copied, setCopied] = useState('')
  const uid = user?.uid

  useEffect(() => {
    if (!db || !uid) return
    getPicks(db, uid).then(setPicks, (caught) => {
      console.error(caught)
      setError('Your lists did not load. Reload to try again.')
    })
  }, [uid])

  async function pick(kind: PickKind) {
    if (!uid) {
      setMustSignIn(true)
      return
    }
    if (!db || !picks || !counts || saving) return
    const before = { picks, counts }
    // Shows right away, and goes back if it can't be saved.
    const next = afterPick(picks, albumId, kind)
    const change = (one: PickKind) => Number(next[one].includes(albumId)) - Number(picks[one].includes(albumId))
    setPicks(next)
    onCounts({ favorite: counts.favorite + change('favorite'), own: counts.own + change('own'), want: counts.want + change('want') })
    setSaving(true)
    setError('')
    setCopied('')
    try {
      const saved = await pickAlbum(db, uid, albumId, kind)
      setPicks(saved.picks)
      onCounts(saved.counts)
    } catch (caught) {
      console.error(caught)
      setPicks(before.picks)
      onCounts(before.counts)
      setError('That did not save. Try again.')
    }
    setSaving(false)
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(upc ?? '')
      setCopied('Copied!')
    } catch {
      setCopied('Could not copy it. Select the number instead.')
    }
  }

  const isPicked = (kind: PickKind) => Boolean(uid && picks?.[kind].includes(albumId))

  // Holds its space until it knows everything, so nothing moves or changes color after it shows.
  const isReady = !loading && counts && (!uid || picks || error)
  return (
    <div className={isReady ? styles.picks : `${styles.picks} ${styles.waiting}`}>
      <div className={styles.top}>
        <h2 id="picks">What about you?</h2>
        {!loading && !uid && mustSignIn ? (
          <span role="alert" className={styles.problem}>
            You must <SignInButton label="sign in" className={buttons.link} /> to save it.
          </span>
        ) : (
          note
        )}
      </div>
      <div className={styles.buttons} role="group" aria-labelledby="picks">
        {pickKinds.map((kind) => (
          <button key={kind} type="button" aria-pressed={isPicked(kind)} disabled={Boolean(uid) && !picks} onClick={() => pick(kind)}>
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
              {icons[kind]}
            </svg>
            {names[kind]}
          </button>
        ))}
        {crowns}
      </div>
      {error && (
        <p role="alert" className={styles.problem}>
          {error}
        </p>
      )}
      {upc && isPicked('want') && (
        <p className={styles.upc}>
          Looking for this one?{' '}
          <button type="button" onClick={copy} aria-label={`Copy UPC ${upc}`}>
            UPC {upc}
          </button>{' '}
          <span role="status">{copied || 'Click to copy, then search for it'}</span>
        </p>
      )}
    </div>
  )
}
