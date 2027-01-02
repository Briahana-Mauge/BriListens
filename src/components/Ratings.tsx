import { useEffect, useState } from 'react'
import { useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import { getPickCounts, pickKinds, type PickCounts, type PickKind } from '../picks.ts'
import { getMyRating, getVisitorRatings, removeRating, saveRating, type VisitorRatings } from '../ratings.ts'
import AlbumPicks from './AlbumPicks.tsx'
import buttons from './Button.module.css'
import CrownPicker from './CrownPicker.tsx'
import CrownRating from './CrownRating.tsx'
import SignInButton from './SignInButton.tsx'
import styles from './Ratings.module.css'

const words: Record<PickKind, [string, string]> = {
  favorite: ['favorite', 'favorites'],
  own: ['owns it', 'own it'],
  want: ['wants it', 'want it'],
}

// What the visitor thinks of a CD, then what all of them say. I rate in Admin, and own all of
// these, so I only see what they say. My own rating is with my CD's details.
export default function Ratings({ albumId, upc }: { albumId: string; upc?: string }) {
  const { user, isOwner } = useAuth()
  const [visitors, setVisitors] = useState<VisitorRatings | null>(null)
  const [averageFailed, setAverageFailed] = useState(false)
  const [counts, setCounts] = useState<PickCounts | null>(null)
  // Undefined until we know, and null when they have not rated it.
  const [mine, setMine] = useState<number | null | undefined>(undefined)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const [mustSignIn, setMustSignIn] = useState(false)
  const uid = user?.uid

  useEffect(() => {
    if (!db) return
    // Without this the rest of the page still works, so a failure only hides the average.
    getVisitorRatings(db, albumId).then(setVisitors, (error) => {
      console.error(error)
      setAverageFailed(true)
    })
    // The buttons still work without the totals.
    getPickCounts(db, albumId).then(setCounts, (error) => {
      console.error(error)
      setCounts({ favorite: 0, own: 0, want: 0 })
    })
  }, [albumId])

  useEffect(() => {
    if (!db || !uid) return
    getMyRating(db, albumId, uid).then(setMine, () => setMessage('Could not load your rating. Reload to try again.'))
  }, [albumId, uid])

  async function change(stars: number | null) {
    if (!db || !uid) return
    const before = mine
    setMine(stars)
    setSaving(true)
    setMessage('')
    setMustSignIn(false)
    try {
      if (stars === null) await removeRating(db, albumId, uid)
      else await saveRating(db, albumId, uid, stars)
      setMessage(stars === null ? 'Rating removed.' : 'Saved!')
      getVisitorRatings(db, albumId).then(setVisitors, console.error)
    } catch {
      setMine(before)
      setMessage('Could not save your rating. Try again.')
    }
    setSaving(false)
  }

  const average = visitors?.count && visitors.average !== null ? Math.round(visitors.average * 10) / 10 : null
  const totals = pickKinds.flatMap((kind) => (counts?.[kind] ? `${counts[kind].toLocaleString()} ${words[kind][counts[kind] === 1 ? 0 : 1]}` : []))

  // People who are not signed in get the crowns too, and hear about signing in when they click one.
  const crowns = (
    <CrownPicker
      value={user ? (mine ?? null) : null}
      disabled={Boolean(user) && mine === undefined}
      onChange={user ? change : () => setMustSignIn(true)}
    />
  )
  // Beside the heading, so it needs no line of its own.
  const note =
    !user && mustSignIn ? (
      <span role="alert" className={styles.mustSignIn}>
        You must <SignInButton label="sign in" className={buttons.link} /> to rate it.
      </span>
    ) : (
      <>
        <span role="status">{(user && message) || (user && mine ? `You gave it ${mine}` : 'Click a crown, or half of one, to rate it')}</span>
        {user && mine && !saving && (
          <button type="button" className={buttons.link} onClick={() => change(null)}>
            Remove
          </button>
        )}
      </>
    )

  return (
    <>
      {!isOwner && <AlbumPicks albumId={albumId} upc={upc} counts={counts} onCounts={setCounts} crowns={crowns} note={note} />}
      <h2 className={styles.heading}>What visitors say</h2>
      <div className={styles.visitors}>
        {average !== null ? (
          <p className={styles.average}>
            <CrownRating rating={average} />{' '}
            <small>
              ({visitors?.count} {visitors?.count === 1 ? 'rating' : 'ratings'})
            </small>
          </p>
        ) : (
          !averageFailed && <p>{visitors ? 'No ratings yet' : 'Loading...'}</p>
        )}
        {totals.length > 0 && <p>{totals.join(' · ')}</p>}
      </div>
    </>
  )
}
