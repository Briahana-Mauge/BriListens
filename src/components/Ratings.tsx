import { useEffect, useState } from 'react'
import { useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import { getMyRating, getVisitorRatings, removeRating, saveRating, type VisitorRatings } from '../ratings.ts'
import buttons from './Button.module.css'
import CrownPicker from './CrownPicker.tsx'
import CrownRating from './CrownRating.tsx'
import SignInButton from './SignInButton.tsx'
import styles from './Ratings.module.css'

// Three columns: my rating, the visitor's own, which they can click, and the visitor average.
// I rate in Admin, so I only see the first and last.
interface Props {
  albumId: string
  brisRating?: number
}

export default function Ratings({ albumId, brisRating }: Props) {
  const { user, loading, isOwner } = useAuth()
  const [visitors, setVisitors] = useState<VisitorRatings | null>(null)
  const [averageFailed, setAverageFailed] = useState(false)
  // Undefined until we know, and null when they have not rated it.
  const [mine, setMine] = useState<number | null | undefined>(undefined)
  // On phones a saved rating is small, and the Change button makes it big enough to tap again.
  const [changing, setChanging] = useState(false)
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
  }, [albumId])

  useEffect(() => {
    if (!db || !uid) return
    getMyRating(db, albumId, uid).then(setMine, () => setMessage('Could not load your rating. Reload to try again.'))
  }, [albumId, uid])

  async function change(stars: number | null) {
    if (!db || !uid) return
    const before = mine
    setMine(stars)
    setChanging(false)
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

  // I rate albums in Admin, so I only see everyone else's average. People who are not signed
  // in get the crowns too, and hear about signing in when they click one.
  const canRate = !loading && !isOwner
  const average = visitors?.count && visitors.average !== null ? Math.round(visitors.average * 10) / 10 : null
  const count = visitors && `${visitors.count} ${visitors.count === 1 ? 'rating' : 'ratings'}`

  return (
    <div className={styles.ratings}>
      <div className={styles.columns}>
        <div>
          <h2>Bri's rating</h2>
          {brisRating ? (
            <>
              <CrownRating rating={brisRating} />
              <p className={styles.note}>{brisRating} out of 5</p>
            </>
          ) : (
            <p>Not rated yet</p>
          )}
        </div>
        {/* Holds its spot while it loads, and is left out if it can't. */}
        {!averageFailed && (
          <div>
            <h2>Visitor average</h2>
            {average !== null ? (
              <>
                <CrownRating rating={average} />
                <p className={styles.note}>
                  {average} out of 5 ({count})
                </p>
              </>
            ) : (
              <p>{visitors ? 'No ratings yet' : 'Loading...'}</p>
            )}
          </div>
        )}
        {canRate && (
          <div className={user && mine && !changing ? `${styles.yours} ${styles.rated}` : styles.yours}>
            <h2>Your rating</h2>
            <CrownPicker
              value={user ? (mine ?? null) : null}
              disabled={Boolean(user) && mine === undefined}
              onChange={user ? change : () => setMustSignIn(true)}
            />
            {!user && mustSignIn ? (
              <div role="alert" className={styles.mustSignIn}>
                You must <SignInButton label="sign in" className={buttons.link} /> to rate it.
              </div>
            ) : (
              <p className={styles.note}>
                <span role="status">
                  {(user && message) || (user && mine ? `${mine} out of 5` : 'Click a crown, or half of one')}
                </span>
                {user && mine && !saving && (
                  <>
                    <button type="button" className={styles.change} onClick={() => setChanging(!changing)}>
                      {changing ? 'Cancel' : 'Change'}
                    </button>
                    <button type="button" onClick={() => change(null)}>
                      Remove
                    </button>
                  </>
                )}
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
