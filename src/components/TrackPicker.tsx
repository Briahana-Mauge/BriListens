import { useEffect, useState } from 'react'
import { getTracks, type AppleTrack } from '../apple.ts'
import styles from './TrackPicker.module.css'

interface Props {
  collectionId: number
  hidden: number[]
  onHiddenChange: (ids: number[]) => void
  // Undefined means Apple's own labels are right.
  explicit?: number[]
  onExplicitChange: (ids?: number[]) => void
}

export default function TrackPicker({ collectionId, hidden, onHiddenChange, explicit, onExplicitChange }: Props) {
  const [tracks, setTracks] = useState<AppleTrack[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchTracks = async () => {
      try {
        setTracks(await getTracks(collectionId))
      } catch (err) {
        console.error(err)
        setError('Could not load the songs.')
      }
    }

    fetchTracks()
  }, [collectionId])

  const appleExplicit = (tracks ?? []).filter((track) => track.trackExplicitness === 'explicit').map((track) => track.trackId)
  const currentExplicit = explicit ?? appleExplicit

  function changeExplicit(id: number, isExplicit: boolean) {
    const next = isExplicit ? [...currentExplicit, id] : currentExplicit.filter((other) => other !== id)
    // Back to what Apple says, so there is no correction to save.
    const sameAsApple = next.length === appleExplicit.length && next.every((other) => appleExplicit.includes(other))
    onExplicitChange(sameAsApple ? undefined : next)
  }

  return (
    <fieldset className={styles.picker}>
      <legend>Songs</legend>
      <p>
        Untick any song that isn't on your copy. Apple's explicit labels are filled in for you, so fix any that are
        wrong.
      </p>
      {error && <p role="alert">{error}</p>}
      {tracks === null && !error && <p>Loading songs...</p>}
      <ul className={styles.songs}>
        {tracks?.map((track) => (
          <li key={track.trackId} className={hidden.includes(track.trackId) ? styles.missing : undefined}>
            <span>
              {track.trackNumber}. {track.trackName}
            </span>
            <label>
              <input
                type="checkbox"
                aria-label={`${track.trackName}: on my CD`}
                checked={!hidden.includes(track.trackId)}
                onChange={(event) =>
                  onHiddenChange(
                    event.target.checked ? hidden.filter((id) => id !== track.trackId) : [...hidden, track.trackId],
                  )
                }
              />{' '}
              On my CD
            </label>
            <label>
              <input
                type="checkbox"
                aria-label={`${track.trackName}: explicit`}
                checked={currentExplicit.includes(track.trackId)}
                onChange={(event) => changeExplicit(track.trackId, event.target.checked)}
              />{' '}
              Explicit
            </label>
          </li>
        ))}
      </ul>
    </fieldset>
  )
}
