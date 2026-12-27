import { useEffect, useState } from 'react'
import type { Explicitness } from '../albums.ts'
import { getTracks, type AppleTrack } from '../apple.ts'
import { censor } from '../censor.ts'
import Player from './Player.tsx'
import styles from './TrackList.module.css'

// Keeps the "E" beside the last word, so it never wraps onto a line by itself.
function SongTitle({ title, isExplicit }: { title: string; isExplicit: boolean }) {
    const lastWord = title.lastIndexOf(' ') + 1
    return (
        <>
            {title.slice(0, lastWord)}
            <span className={styles.lastWord}>
                {title.slice(lastWord)}
                {isExplicit && (
                    <span className={styles.explicit} role="img" aria-label="Explicit" title="Explicit">
                        E
                    </span>
                )}
            </span>
        </>
    )
}

interface Props {
    collectionId: number
    // What my own copy is, which may differ from Apple's version.
    explicitness: Explicitness
    artworkUrl: string
}

export default function TrackList({ collectionId, explicitness, artworkUrl }: Props) {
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

    function playRandom() {
        // Leave out the current song, so every click plays something new.
        const choices = tracks?.filter((track) => track.previewUrl && track.trackId !== playing?.trackId)
        if (choices?.length) setPlaying(choices[Math.floor(Math.random() * choices.length)])
    }

    return (
        <section>
            <h2>Songs</h2>
            {error && <p role="alert">{error}</p>}
            {tracks === null && !error && <p>Loading songs...</p>}
            {explicitness === 'clean' && hasExplicit && (
                <p className={styles.note}>
                    <strong>Note:</strong> These previews are from the explicit version. Bri's copy is the clean version.
                </p>
            )}
            {explicitness === 'explicit' && hasClean && (
                <p className={styles.note}>
                    <strong>Note:</strong> These previews are from the clean version. Bri's copy is the explicit version.
                </p>
            )}
            {tracks && (
                <>
                    <Player
                        title={playing ? titleOf(playing) : undefined}
                        src={playing?.previewUrl}
                        cover={artworkUrl.replace('100x100bb', '200x200bb')}
                        onEnded={() => setPlaying(null)}
                        onShuffle={playRandom}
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
                                <span className={styles.name}>
                                    <SongTitle title={titleOf(track)} isExplicit={track.trackExplicitness === 'explicit'} />
                                </span>
                                {track.previewUrl ? (
                                    <button
                                        type="button"
                                        className={styles.play}
                                        aria-label={`${playing?.trackId === track.trackId ? 'Stop' : 'Play'} ${titleOf(track)}`}
                                        onClick={() => setPlaying(playing?.trackId === track.trackId ? null : track)}
                                    >
                                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                                            <path d={playing?.trackId === track.trackId ? 'M5 5h14v14H5z' : 'M7 4l14 8-14 8z'} />
                                        </svg>
                                    </button>
                                ) : (
                                    <span>No preview for this track</span>
                                )}
                            </li>
                        ))}
                    </ul>
                    <div className={styles.footer}>
                        <span>Previews from Apple Music</span>
                        {tracks[0]?.collectionViewUrl && (
                            <a className={styles.apple} href={tracks[0].collectionViewUrl} target="_blank" rel="noreferrer">
                                Listen on Apple Music
                            </a>
                        )}
                    </div>
                </>
            )}
        </section>
    )
}
