import { Fragment, useEffect, useState } from 'react'
import type { Explicitness } from '../albums.ts'
import { getTracks, type AppleTrack } from '../apple.ts'
import { censor } from '../censor.ts'
import { orderSongs, secretName } from '../trackOrder.ts'
import ExplicitTitle from './ExplicitTitle.tsx'
import Player from './Player.tsx'
import styles from './TrackList.module.css'

interface Props {
    // Left out for a CD that Apple does not have.
    collectionId?: number
    // What my own copy is, which may differ from Apple's version.
    explicitness: Explicitness
    artworkUrl: string
    // My corrections to Apple's list, made in Admin.
    hiddenTrackIds?: number[]
    explicitTrackIds?: number[]
    trackNumbers?: Record<string, number>
    extraTracks?: string[]
    secretSongs?: string[]
    discCount?: number
    discStarts?: number[]
}

export default function TrackList({
    collectionId,
    explicitness,
    artworkUrl,
    hiddenTrackIds,
    explicitTrackIds,
    trackNumbers,
    extraTracks,
    secretSongs,
    discCount,
    discStarts,
}: Props) {
    const [allTracks, setAllTracks] = useState<AppleTrack[] | null>(null)
    const [error, setError] = useState('')
    const [playing, setPlaying] = useState<AppleTrack | null>(null)
    const [showUncensored, setShowUncensored] = useState(false)

    useEffect(() => {
        if (!collectionId) return
        const fetchTracks = async () => {
            try {
                const trackList = await getTracks(collectionId)
                setAllTracks(trackList)
            } catch (err) {
                console.error(err)
                setError('Failed to fetch preview tracks')
            }
        }

        fetchTracks()
    }, [collectionId])

    // Apple's songs, without the ones that are not on my CD, and with my explicit labels.
    const tracks = allTracks
        ?.filter((track) => !hiddenTrackIds?.includes(track.trackId))
        .map((track) =>
            explicitTrackIds
                ? { ...track, trackExplicitness: explicitTrackIds.includes(track.trackId) ? 'explicit' : 'notExplicit' }
                : track,
        )

    const isLoading = Boolean(collectionId) && allTracks === null && !error
    const songs = orderSongs(tracks ?? [], { trackNumbers, extraTracks, discCount, discStarts })
    const hasDiscs = songs.some(({ disc }) => disc !== songs[0].disc)

    const hasExplicit = tracks?.some((track) => track.trackExplicitness === 'explicit')
    const hasClean = tracks?.some((track) => track.trackExplicitness === 'cleaned')
    const hasSwearing = songs.some(({ title }) => censor(title) !== title)
    const shown = (title: string) => (showUncensored ? title : censor(title))

    function playRandom() {
        // Leave out the current song, so every click plays something new.
        const choices = tracks?.filter((track) => track.previewUrl && track.trackId !== playing?.trackId)
        if (choices?.length) setPlaying(choices[Math.floor(Math.random() * choices.length)])
    }

    return (
        <section>
            <h2>Songs</h2>
            {error && <p role="alert">{error}</p>}
            {isLoading && <p>Loading songs...</p>}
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
                <Player
                    title={playing ? shown(playing.trackName) : undefined}
                    isSecret={playing ? secretSongs?.includes(String(playing.trackId)) : false}
                    src={playing?.previewUrl}
                    cover={artworkUrl.replace('100x100bb', '200x200bb')}
                    onEnded={() => setPlaying(null)}
                    onShuffle={playRandom}
                />
            )}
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
            {!isLoading && (
                <ul className={styles.songs}>
                    {songs.map(({ key, title, disc, number, track }) => {
                        const isPlaying = track !== undefined && playing?.trackId === track.trackId
                        return (
                            <Fragment key={key}>
                                {hasDiscs && number === 1 && <li className={styles.disc}>Disc {disc}</li>}
                                <li className={isPlaying ? styles.current : undefined}>
                                    <span className={styles.number}>{number}</span>
                                    <span className={styles.name}>
                                        <ExplicitTitle title={shown(title)} isExplicit={track?.trackExplicitness === 'explicit'} />
                                        {secretSongs?.includes(secretName({ title, track })) && (
                                            <small className={styles.secret}>Hidden track</small>
                                        )}
                                    </span>
                                    {track?.previewUrl ? (
                                        <button
                                            type="button"
                                            className={styles.play}
                                            aria-label={`${isPlaying ? 'Stop' : 'Play'} ${shown(title)}`}
                                            onClick={() => setPlaying(isPlaying ? null : track)}
                                        >
                                            <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                                                <path d={isPlaying ? 'M5 5h14v14H5z' : 'M7 4l14 8-14 8z'} />
                                            </svg>
                                        </button>
                                    ) : (
                                        <span className={styles.noPreview}>No preview for this track</span>
                                    )}
                                </li>
                            </Fragment>
                        )
                    })}
                </ul>
            )}
            {tracks && (
                <div className={styles.footer}>
                    <span>Previews from Apple Music</span>
                    {tracks[0]?.collectionViewUrl && (
                        <a className={styles.apple} href={tracks[0].collectionViewUrl} target="_blank" rel="noreferrer">
                            Listen on Apple Music
                        </a>
                    )}
                </div>
            )}
        </section>
    )
}
