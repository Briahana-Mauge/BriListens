import { Fragment, useEffect, useState } from 'react'
import { countThing } from '../analytics.ts'
import type { Explicitness } from '../albums.ts'
import { getSongs, getTracks, savedSongs, savedTracks, type AppleTrack } from '../apple.ts'
import { censor } from '../censor.ts'
import { linkedSongIds, orderSongs, songName, specialMentions, type CdSong } from '../trackOrder.ts'
import { usePlaylist } from '../usePlaylist.ts'
import AppleCredit from './AppleCredit.tsx'
import { FavoriteCrown } from './Crown.tsx'
import ExplicitTitle from './ExplicitTitle.tsx'
import Player, { PlayerToggle } from './Player.tsx'
import styles from './TrackList.module.css'

interface Props {
    // Left out for a CD that Apple does not have.
    collectionId?: number
    // What my own copy is, which may differ from Apple's version.
    explicitness: Explicitness
    artist: string
    artworkUrl: string
    // My corrections to Apple's list, made in Admin.
    hiddenTrackIds?: number[]
    explicitTrackIds?: number[]
    trackNumbers?: Record<string, number>
    extraTracks?: string[]
    secretSongs?: string[]
    favoriteSongs?: string[]
    bonusSongs?: string[]
    specialBonusSongs?: string[]
    explicitSongs?: string[]
    discCount?: number
    discStarts?: number[]
}

// A song on the CD, one hidden inside another, or a special mention. Only the first has a number.
type Row = Pick<CdSong, 'key' | 'title' | 'track' | 'previewId'> & Partial<Pick<CdSong, 'number'>> & { preview?: AppleTrack; isInside?: boolean; alsoInside?: string[] }

export default function TrackList({
    collectionId,
    explicitness,
    artist,
    artworkUrl,
    hiddenTrackIds,
    explicitTrackIds,
    trackNumbers,
    extraTracks,
    secretSongs,
    favoriteSongs,
    bonusSongs,
    specialBonusSongs,
    explicitSongs,
    discCount,
    discStarts,
}: Props) {
    const [allTracks, setAllTracks] = useState<AppleTrack[] | null>(() => (collectionId && savedTracks(collectionId)) || null)
    const [error, setError] = useState('')
    // As text, so the effect below runs again only when the links change.
    const linkedIds = linkedSongIds(extraTracks).join(',')
    // Songs I typed in that Apple has on another album.
    const [linkedTracks, setLinkedTracks] = useState<AppleTrack[]>(() => savedSongs(linkedSongIds(extraTracks)) ?? [])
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

    useEffect(() => {
        if (!linkedIds) return
        // Without these the songs still show, just with no preview.
        getSongs(linkedIds.split(',').map(Number)).then(setLinkedTracks, console.error)
    }, [linkedIds])

    // Apple's songs, without the ones that are not on my CD, and with my explicit labels.
    const tracks = allTracks
        ?.filter((track) => !hiddenTrackIds?.includes(track.trackId))
        .map((track) =>
            explicitTrackIds
                ? { ...track, trackExplicitness: explicitTrackIds.includes(track.trackId) ? 'explicit' : 'notExplicit' }
                : track,
        )

    const isLoading = Boolean(collectionId) && allTracks === null && !error
    const linked = (previewId?: number) => linkedTracks.find((track) => track.trackId === previewId)
    const songs = orderSongs(tracks ?? [], { trackNumbers, extraTracks, discCount, discStarts }).map((song) => ({
        ...song,
        preview: song.track ?? linked(song.previewId),
        // With a link, a hidden song gets its own line and play button, right under this one.
        hiddenInside: song.hiddenInside
            .filter((hidden) => hidden.previewId)
            .map((hidden) => ({ ...hidden, preview: linked(hidden.previewId), isInside: true })),
        // Without one it is only part of this track, so this line names it.
        alsoInside: song.hiddenInside.filter((hidden) => !hidden.previewId).map(({ title }) => title),
    }))
    const mentions = specialMentions(extraTracks).map((song) => ({
        ...song,
        preview: linked(song.previewId),
    }))
    const everySong: Row[] = [...songs.flatMap((song) => [song, ...song.hiddenInside]), ...mentions]
    const { playingKey, play, nextSong, randomSong, songEnded, auto, setAuto, shuffle, setShuffle } = usePlaylist(
        everySong.filter((song) => song.preview?.previewUrl),
    )
    const playing = everySong.find((song) => song.key === playingKey)
    // Already there while the songs load, so nothing moves when they come in.
    // When most songs have nothing to play, such as on a mixtape, one note says so instead of every
    // line. Goes by the links, so it does not change while they load.
    const playable = everySong.filter((song) => (song.track ? song.track.previewUrl : song.previewId)).length
    const isMostlySilent = !isLoading && !error && everySong.length > 0 && playable < everySong.length / 2
    const hasPlayer = isLoading || Boolean(tracks?.length) || everySong.some((song) => song.preview)
    const hasDiscs = songs.some(({ disc }) => disc !== songs[0].disc)

    const hasExplicit = tracks?.some((track) => track.trackExplicitness === 'explicit')
    const hasClean = tracks?.some((track) => track.trackExplicitness === 'cleaned')
    const hasSwearing = everySong.some(({ title, alsoInside = [] }) => [title, ...alsoInside].some((name) => censor(name) !== name))
    const shown = (title: string) => (showUncensored ? title : censor(title))

    // Only songs people pick, not the ones that play by themselves.
    function pick(song?: Row) {
        if (song) countThing('song', `${song.title}, ${artist}`)
        play(song)
    }

    function pickRandom() {
        const song = randomSong()
        if (song) pick(song)
    }

    // Such as "Hidden track", "Special bonus track", or "Hidden bonus track". A special mention is not on the CD, so it is neither.
    function markOf(song: Row) {
        if (song.isInside) return 'Hidden track'
        if (song.number === undefined) return undefined
        const isHidden = secretSongs?.includes(songName(song))
        const isSpecial = specialBonusSongs?.includes(songName(song))
        const isBonus = isSpecial || bonusSongs?.includes(songName(song))
        if (!isHidden && !isBonus) return undefined
        const words = [isHidden && 'hidden', isSpecial && 'special', isBonus && 'bonus', 'track'].filter(Boolean).join(' ')
        return words[0].toUpperCase() + words.slice(1)
    }

    function isFavorite(song: Row) {
        return song.number !== undefined && Boolean(favoriteSongs?.includes(songName(song)))
    }

    // Songs I typed in are explicit when I say so, or when Apple's version of them is.
    function isExplicit({ title, track, preview }: Row) {
        return preview?.trackExplicitness === 'explicit' || (!track && Boolean(explicitSongs?.includes(title)))
    }

    function songRow(song: Row) {
        const { key, title, number, preview, isInside, alsoInside = [] } = song
        const isPlaying = key === playingKey
        const mark = markOf(song)
        return (
            <li key={key} className={[isPlaying && styles.current, isInside && styles.inside].filter(Boolean).join(' ') || undefined}>
                {/* Every song gets the space, so the numbers stay lined up. */}
                {favoriteSongs && <span className={styles.crown}>{isFavorite(song) && <FavoriteCrown />}</span>}
                <span className={styles.number}>{number}</span>
                <span className={styles.name}>
                    <ExplicitTitle title={shown(title)} isExplicit={isExplicit(song)} />
                    {mark && <small className={styles.mark}>{mark}</small>}
                    {alsoInside.map((name) => (
                        <small key={name} className={styles.mark}>
                            Hidden track: <ExplicitTitle title={shown(name)} isExplicit={Boolean(explicitSongs?.includes(name))} />
                        </small>
                    ))}
                </span>
                {preview?.previewUrl ? (
                    <button
                        type="button"
                        className={styles.play}
                        aria-label={`${isPlaying ? 'Stop' : 'Play'} ${shown(title)}`}
                        onClick={() => pick(isPlaying ? undefined : song)}
                    >
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">
                            <path d={isPlaying ? 'M5 5h14v14H5z' : 'M7 4l14 8-14 8z'} />
                        </svg>
                    </button>
                ) : (
                    !isMostlySilent && <span className={styles.noPreview}>No preview for this track</span>
                )}
            </li>
        )
    }

    return (
        <section>
            <h2 className={styles.heading}>
                Songs{hasPlayer && <small> (30-second previews)</small>}
            </h2>
            {error && <p role="alert">{error}</p>}
            {explicitness === 'clean' && hasExplicit && (
                <p className={styles.note}>
                    <strong>Note:</strong> These previews are from the explicit version. Bri's copy is the clean version.
                </p>
            )}
            {/* One or two clean songs on an explicit album do not make it the clean version. */}
            {explicitness === 'explicit' && hasClean && !hasExplicit && (
                <p className={styles.note}>
                    <strong>Note:</strong> These previews are from the clean version. Bri's copy is the explicit version.
                </p>
            )}
            {isMostlySilent && (
                <p className={styles.note}>
                    {playable > 0 ? 'Only some of these songs have previews.' : 'There are no previews for this one.'} That's why Bri keeps the CD!
                </p>
            )}
            {hasPlayer && (
                <Player
                    title={playing ? shown(playing.title) : undefined}
                    mark={playing && markOf(playing)}
                    isFavorite={playing && isFavorite(playing)}
                    src={playing?.preview?.previewUrl}
                    cover={artworkUrl}
                    onPlay={playable > 0 ? () => pick(nextSong()) : undefined}
                    onEnded={songEnded}
                    onShuffle={pickRandom}
                >
                    <PlayerToggle on={auto} label="Autoplay" title="Play the next song by itself" onChange={setAuto} />
                    <PlayerToggle on={shuffle} label="Shuffle" title="Play in a random order" onChange={setShuffle} />
                </Player>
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
            {isLoading ? (
                <p className={styles.loading}>Loading songs...</p>
            ) : (
                <ul className={styles.songs}>
                    {songs.map((song) => (
                        <Fragment key={song.key}>
                            {hasDiscs && song.number === 1 && <li className={styles.disc}>Disc {song.disc}</li>}
                            {songRow(song)}
                            {song.hiddenInside.map(songRow)}
                        </Fragment>
                    ))}
                    {mentions.length > 0 && (
                        <li className={styles.disc}>
                            {mentions.length > 1 ? 'Special mentions' : 'Special mention'}
                            <small>Not on this CD, but worth a listen</small>
                        </li>
                    )}
                    {mentions.map(songRow)}
                </ul>
            )}
            {hasPlayer && (
                <div className={styles.footer}>
                    {/* The album, or a song from it when Apple has it only on other albums. */}
                    <AppleCredit href={tracks?.[0]?.collectionViewUrl ?? everySong.find((song) => song.preview)?.preview?.trackViewUrl} />
                </div>
            )}
        </section>
    )
}
