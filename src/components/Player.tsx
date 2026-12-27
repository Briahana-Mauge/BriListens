import { useRef, useState } from 'react'
import styles from './Player.module.css'

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`
}

interface Props {
  title?: string
  // A secret song that the back of the CD does not list.
  isSecret?: boolean
  src?: string
  // Album cover for the disc label.
  cover?: string
  onEnded: () => void
  // Clicking the disc plays a random song.
  onShuffle: () => void
}

export default function Player({ title, isSecret, src, cover, onEnded, onShuffle }: Props) {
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

      <button
        type="button"
        className={isPlaying ? `${styles.disc} ${styles.spinning}` : styles.disc}
        aria-label="Play a random song"
        title="Play a random song"
        onClick={onShuffle}
      >
        {cover && <img src={cover} alt="" />}
      </button>

      <button
        type="button"
        className={styles.play}
        disabled={!src || failed}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        onClick={() => (paused ? audio.current?.play() : audio.current?.pause())}
      >
        <svg viewBox="0 0 24 24" width="20" height="20" fill="currentColor" aria-hidden="true">
          <path d={isPlaying ? 'M6 4h4v16H6zM14 4h4v16h-4z' : 'M7 4l14 8-14 8z'} />
        </svg>
      </button>

      <div className={styles.song}>
        <span className={title ? styles.title : styles.hint} role="status">
          {isSecret && !failed && <small className={styles.secret}>Hidden track</small>}
          {failed ? 'This preview could not play.' : (title ?? (
            <>
              <span>Pick a song to preview</span> <span>or tap the disc to shuffle</span>
            </>
          ))}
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
    </div>
  )
}
