import { Fragment, useEffect, useState } from 'react'
import { getTracks, type AppleTrack } from '../apple.ts'
import { orderSongs, songName, specialMentions } from '../trackOrder.ts'
import Crown from './Crown.tsx'
import styles from './TrackPicker.module.css'

interface Props {
  // Left out for a CD that Apple does not have.
  collectionId?: number
  hidden: number[]
  onHiddenChange: (ids: number[]) => void
  // Undefined means Apple's own labels are right.
  explicit?: number[]
  onExplicitChange: (ids?: number[]) => void
  // Only the songs I moved, by Apple's track ID.
  numbers: Record<string, number>
  onNumbersChange: (numbers: Record<string, number>) => void
  extraTracks: string[]
  // Favorite, hidden, and bonus tracks, as songName saves them.
  favoriteSongs: string[]
  onFavoriteSongsChange: (names: string[]) => void
  secretSongs: string[]
  onSecretSongsChange: (names: string[]) => void
  bonusSongs: string[]
  onBonusSongsChange: (names: string[]) => void
  specialBonusSongs: string[]
  onSpecialBonusSongsChange: (names: string[]) => void
  // Titles of the explicit songs I typed in.
  explicitSongs: string[]
  onExplicitSongsChange: (names: string[]) => void
  discCount: number
  discStarts: number[]
  onDiscStartsChange: (ids: number[]) => void
}

// Waits until I leave the box or press Enter, so the list does not jump around while I type.
function NumberBox({ value, label, onChange }: { value: number; label: string; onChange: (value?: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null)

  function finish() {
    if (draft !== null && draft !== String(value)) onChange(Number(draft) > 0 ? Math.floor(Number(draft)) : undefined)
    setDraft(null)
  }

  return (
    <input
      type="number"
      min={1}
      aria-label={label}
      value={draft ?? value}
      onChange={(event) => setDraft(event.target.value)}
      onBlur={finish}
      onKeyDown={(event) => {
        if (event.key !== 'Enter') return
        event.preventDefault()
        finish()
      }}
    />
  )
}

export default function TrackPicker({
  collectionId,
  hidden,
  onHiddenChange,
  explicit,
  onExplicitChange,
  numbers,
  onNumbersChange,
  extraTracks,
  favoriteSongs,
  onFavoriteSongsChange,
  secretSongs,
  onSecretSongsChange,
  bonusSongs,
  onBonusSongsChange,
  specialBonusSongs,
  onSpecialBonusSongsChange,
  explicitSongs,
  onExplicitSongsChange,
  discCount,
  discStarts,
  onDiscStartsChange,
}: Props) {
  const [tracks, setTracks] = useState<AppleTrack[] | null>(collectionId ? null : [])
  const [error, setError] = useState('')

  useEffect(() => {
    if (!collectionId) return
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
  const onMyCd = (tracks ?? []).filter((track) => !hidden.includes(track.trackId))
  const songs = orderSongs(onMyCd, { trackNumbers: numbers, extraTracks, discCount, discStarts })
  const hasDiscs = songs.some(({ disc }) => disc !== songs[0].disc)
  const notOnMyCd = (tracks ?? []).filter((track) => hidden.includes(track.trackId))

  // Apple already splits most double albums. Ask only when it lists too few discs.
  const appleDiscs = new Set(tracks?.map((track) => track.discNumber)).size
  const discsToMark = tracks && appleDiscs < discCount ? Array.from({ length: discCount - 1 }, (_, index) => index) : []

  function changeDiscStart(index: number, id: number) {
    onDiscStartsChange(discsToMark.map((other) => (other === index ? id : (discStarts[other] ?? 0))))
  }

  function changeExplicit(id: number, isExplicit: boolean) {
    const next = isExplicit ? [...currentExplicit, id] : currentExplicit.filter((other) => other !== id)
    // Back to what Apple says, so there is no correction to save.
    const sameAsApple = next.length === appleExplicit.length && next.every((other) => appleExplicit.includes(other))
    onExplicitChange(sameAsApple ? undefined : next)
  }

  function changeNumber(id: number, number?: number) {
    const next = { ...numbers }
    if (number) next[id] = number
    else delete next[id]
    onNumbersChange(next)
  }

  const markBox = (label: string, marked: string[], onChange: (names: string[]) => void, title: string, track?: AppleTrack) => {
    const name = songName({ title, track })
    return (
      <label>
        <input
          type="checkbox"
          aria-label={`${title}: ${label.toLowerCase()}`}
          disabled={track && hidden.includes(track.trackId)}
          checked={marked.includes(name)}
          onChange={(event) => onChange(event.target.checked ? [...marked, name] : marked.filter((other) => other !== name))}
        />{' '}
        {label}
      </label>
    )
  }
  const crownButton = (title: string, track?: AppleTrack) => {
    const name = songName({ title, track })
    const on = favoriteSongs.includes(name)
    return (
      <button
        type="button"
        className={styles.crown}
        aria-pressed={on}
        aria-label={`${title}: my favorite`}
        title="My favorite"
        onClick={() => onFavoriteSongsChange(on ? favoriteSongs.filter((other) => other !== name) : [...favoriteSongs, name])}
      >
        <Crown on={on} />
      </button>
    )
  }
  const explicitBox = (title: string) => markBox('Explicit', explicitSongs, onExplicitSongsChange, title)
  const markBoxes = (title: string, track?: AppleTrack) => (
    <>
      {markBox('Hidden track', secretSongs, onSecretSongsChange, title, track)}
      {markBox('Bonus track', bonusSongs, onBonusSongsChange, title, track)}
      {markBox('Special bonus track', specialBonusSongs, onSpecialBonusSongsChange, title, track)}
    </>
  )

  const boxes = (track: AppleTrack) => (
    <span className={styles.boxes}>
      <label>
        <input
          type="checkbox"
          aria-label={`${track.trackName}: on my CD`}
          checked={!hidden.includes(track.trackId)}
          onChange={(event) =>
            onHiddenChange(event.target.checked ? hidden.filter((id) => id !== track.trackId) : [...hidden, track.trackId])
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
      {markBoxes(track.trackName, track)}
    </span>
  )

  return (
    <div className={styles.picker}>
      {collectionId && (
        <p>
          Untick any song that isn't on your copy, and fix any explicit labels Apple got wrong. If a song is in the wrong
          spot, type its track number and the others will move around it. Clear the number to undo that.
        </p>
      )}
      <p>Click the crown beside a song to add it to your favorites. Those play on the Favorites page.</p>
      <p>
        Tick "Hidden track" for a secret song that isn't listed on the back of the CD, and "Bonus track" for an extra song
        that only some versions have. Use "Special bonus track" if that's what the CD calls it.
      </p>
      {error && <p role="alert">{error}</p>}
      {tracks === null && !error && <p>Loading songs...</p>}
      {discsToMark.map((index) => (
        <p key={index}>
          <label>
            Disc {index + 2} starts with{' '}
            <select value={discStarts[index] ?? 0} onChange={(event) => changeDiscStart(index, Number(event.target.value))}>
              <option value={0}>Choose a song</option>
              {onMyCd.slice(1).map((track) => (
                <option key={track.trackId} value={track.trackId}>
                  {track.trackName}
                </option>
              ))}
            </select>
          </label>
        </p>
      ))}
      {tracks && (
        <ul className={styles.songs}>
          {songs.map(({ key, title, disc, number, track, previewId, hiddenInside }) => (
            <Fragment key={key}>
              {hasDiscs && number === 1 && <li className={styles.disc}>Disc {disc}</li>}
              <li>
                {track ? (
                  <NumberBox
                    value={number}
                    label={`${title}: track number`}
                    onChange={(next) => changeNumber(track.trackId, next)}
                  />
                ) : (
                  <span className={styles.number}>{number}</span>
                )}
                <span>
                  {crownButton(title, track)} {title}
                  {hiddenInside.map((hidden) => (
                    <small key={hidden.key}>
                      Hidden inside: {hidden.title}
                      {hidden.previewId && ' (with a preview)'} {explicitBox(hidden.title)}
                    </small>
                  ))}
                </span>
                {track ? (
                  boxes(track)
                ) : (
                  <span className={styles.boxes}>
                    <em>{previewId ? 'Added below, with a preview' : 'Added below'}</em>
                    {explicitBox(title)}
                    {markBoxes(title)}
                  </span>
                )}
              </li>
            </Fragment>
          ))}
          {specialMentions(extraTracks).map(({ key, title, previewId }) => (
            <li key={key}>
              <span />
              <span>{title}</span>
              <span className={styles.boxes}>
                <em>{previewId ? 'Special mention, with a preview' : 'Special mention'}</em>
                {explicitBox(title)}
              </span>
            </li>
          ))}
          {notOnMyCd.map((track) => (
            <li key={track.trackId} className={styles.missing}>
              <span />
              <span>{track.trackName}</span>
              {boxes(track)}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
