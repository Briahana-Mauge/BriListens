import { cover as coverImage } from '../cover.ts'
import { useRef, useState, type ReactNode } from 'react'
import { FavoriteCrown } from './Crown.tsx'
import styles from './Player.module.css'
import tips from './Tip.module.css'

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

// Apple's previews are AAC, which a few browsers leave out, such as the one inside VS Code.
function failedMessage() {
  const canPlay = document.createElement('audio').canPlayType('audio/mp4; codecs="mp4a.40.2"')
  return canPlay ? 'This preview could not play.' : "This browser can't play the previews. Try Chrome, Safari, or Firefox."
}

interface Props {
  title?: string
  // Only needed when the songs are by different people.
  artist?: string
  // Such as "Hidden track" or "Bonus track".
  mark?: string
  src?: string
  // Album cover for the disc label, or 'crown' for my own blue disc.
  cover?: string
  // Shows a crown beside the title.
  isFavorite?: boolean
  // What the play button does before a song is picked. Without this it waits for one.
  onPlay?: () => void
  onEnded: () => void
  // Clicking the song's name shows it in the list. Only needed when it can be on another page.
  onFind?: () => void
  // Clicking the disc plays a random song.
  onShuffle: () => void
  // More buttons, such as PlayerToggle.
  children?: ReactNode
}

export default function Player({ title, artist, mark, src, cover, isFavorite, onPlay, onEnded, onFind, onShuffle, children }: Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const [paused, setPaused] = useState(true)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.8)
  // iPhones only allow the volume to be changed with the side buttons.
  const [canSetVolume, setCanSetVolume] = useState(true)
  const [failed, setFailed] = useState(false)

  const isPlaying = Boolean(src) && !paused

  return (
    <div className={styles.player} role="group" aria-label="Preview player">
      {src && (
        <audio
          ref={audio}
          src={src}
          autoPlay
          onLoadStart={() => {
            setFailed(false)
            setTime(0)
            setDuration(0)
          }}
          onLoadedMetadata={(event) => {
            event.currentTarget.volume = volume
            setCanSetVolume(event.currentTarget.volume === volume)
            setDuration(event.currentTarget.duration)
          }}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
          onEnded={onEnded}
          onError={() => setFailed(true)}
        />
      )}

      {/* The label is on the outside, so it does not spin with the disc. */}
      <span className={`${styles.discSpot} ${tips.tip}`} data-tip="Play a random song">
        <button
          type="button"
          className={[styles.disc, cover === 'crown' && styles.crownDisc, isPlaying && styles.spinning].filter(Boolean).join(' ')}
          aria-label="Play a random song"
          onClick={onShuffle}
        >
          {cover === 'crown' ? <span className={styles.printedCrown} /> : cover && <img {...coverImage(cover, 200)} alt="" />}
        </button>
      </span>

      <button
        type="button"
        className={styles.play}
        disabled={src ? failed : !onPlay}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={() => {
          if (!src) onPlay?.()
          else if (paused) audio.current?.play()
          else audio.current?.pause()
        }}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d={isPlaying ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'} />
        </svg>
      </button>

      <div className={styles.song}>
        <span className={title && !failed ? styles.title : styles.hint} role="status">
          {mark && !failed && <small className={styles.mark}>{mark}</small>}
          {failed && failedMessage()}
          {!failed && !title && (
            <>
              <span>Pick a song</span> <span>or give the disc a spin</span>
            </>
          )}
          {!failed && title && (
            <>
              <span className={styles.name}>
                {onFind ? (
                  <button type="button" className={`${styles.find} ${tips.tip}`} data-tip="Show this song in the list" onClick={onFind}>
                    <span>{title}</span>
                  </button>
                ) : (
                  title
                )}
                {isFavorite && <> <FavoriteCrown /></>}
              </span>{' '}
              {artist && <span className={styles.artist}>{artist}</span>}
            </>
          )}
        </span>
        <input
          type="range"
          aria-label="Position in the song"
          aria-valuetext={`${clock(time)} of ${clock(duration)}`}
          min={0}
          max={duration || 1}
          step="any"
          value={src ? time : 0}
          disabled={!src || failed}
          onChange={(event) => {
            const next = Number(event.target.value)
            if (audio.current) audio.current.currentTime = next
            setTime(next)
          }}
        />
      </div>

      <span className={styles.time}>
        {clock(src ? time : 0)} / {clock(src ? duration : 0)}
      </span>

      {canSetVolume && (
        <label className={styles.volume}>
          <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
            <path d="M3 9v6h4l5 5V4L7 9zM15 8.5v7a4 4 0 0 0 0-7z" />
          </svg>
          <input
            type="range"
            aria-label="Volume"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(event) => {
              const next = Number(event.target.value)
              if (audio.current) audio.current.volume = next
              setVolume(next)
            }}
          />
        </label>
      )}
      {children && <div className={styles.extras}>{children}</div>}
    </div>
  )
}

// A button that stays on or off, and turns yellow when it is on.
export function PlayerToggle({ on, label, title, onChange }: { on: boolean; label: string; title: string; onChange: (on: boolean) => void }) {
  return (
    <button type="button" className={`${styles.toggle} ${tips.tip}`} aria-pressed={on} aria-description={title} data-tip={title} onClick={() => onChange(!on)}>
      {label}
    </button>
  )
}
