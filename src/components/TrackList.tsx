import { useEffect, useState } from 'react'
import type { Explicitness } from '../albums.ts'
import { getTracks, type AppleTrack } from '../apple.ts'
import { censor } from '../censor.ts'
import Player from './Player.tsx'
import styles from './TrackList.module.css'

interface Props {
    collectionId: number
    // What my own copy is, which may differ from Apple's version.
    explicitness: Explicitness
}

export default function TrackList({ collectionId, explicitness }: Props) {
    const [tracks, setTracks] = useState<AppleTrack[] | null>(null)
    const [error, setError] = useState('')
    const [playing, setPlaying] = useState<AppleTrack | null>(null)
    const [showUncensored, setShowUncensored] = useState(false)

    useEffect(() => {
        const fetchTracks = async () => {
            try {
                const trackList = await getTracks(collectionId)
                setTracks(trackList)
            } catch (err) {
                console.error(err)
                setError('Failed to fetch preview tracks')
            }
        }

        fetchTracks()
    }, [collectionId])

    const hasExplicit = tracks?.some((track) => track.trackExplicitness === 'explicit')
    const hasClean = tracks?.some((track) => track.trackExplicitness === 'cleaned')
    const hasSwearing = tracks?.some((track) => censor(track.trackName) !== track.trackName)
    const titleOf = (track: AppleTrack) => (showUncensored ? track.trackName : censor(track.trackName))

    return (
        <section>
            <h2>Songs</h2>
            {error && <p role="alert">{error}</p>}
            {tracks === null && !error && <p>Loading songs...</p>}
            {explicitness === 'clean' && hasExplicit && (
                <p>Bri owns the clean version. These previews are from the explicit one.</p>
            )}
            {explicitness === 'explicit' && hasClean && (
                <p>Bri owns the explicit version. These previews are from the clean one.</p>
            )}
            {tracks && (
                <>
                    <Player
                        title={playing ? titleOf(playing) : undefined}
                        src={playing?.previewUrl}
                        onEnded={() => setPlaying(null)}
                    />
                    {hasSwearing && (
                        <p>
                            <label>
                                <input
                                    type="checkbox"
                                    checked={showUncensored}
                                    onChange={(event) => setShowUncensored(event.target.checked)}
                                />{' '}
                                Show uncensored titles
                            </label>
                        </p>
                    )}
                    <ul className={styles.songs}>
                        {tracks.map((track) => (
                            <li key={track.trackId} className={playing?.trackId === track.trackId ? styles.current : undefined}>
                                <span className={styles.number}>{track.trackNumber}</span>
                                <span className={styles.name}>{titleOf(track)}</span>
                                {track.previewUrl ? (
                                    <button
                                        type="button"
                                        aria-label={`${playing?.trackId === track.trackId ? 'Stop' : 'Play'} ${titleOf(track)}`}
                                        onClick={() => setPlaying(playing?.trackId === track.trackId ? null : track)}
                                    >
                                        {playing?.trackId === track.trackId ? 'Stop' : 'Play'}
                                    </button>
                                ) : (
                                    <span>No preview for this track</span>
                                )}
                            </li>
                        ))}
                    </ul>
                </>
            )}
        </section>
    )
}
