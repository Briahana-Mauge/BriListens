import { cover } from '../cover.ts'
import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { countThing } from '../analytics.ts'
import { listAlbums, type Album } from '../albums.ts'
import { compareNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import { censor } from '../censor.ts'
import AlbumCard from '../components/AlbumCard.tsx'
import { IconKey } from '../components/AlbumIcon.tsx'
import bar from '../components/SilverBar.module.css'
import Crown from '../components/Crown.tsx'
import AppleCredit from '../components/AppleCredit.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import Pager from '../components/Pager.tsx'
import Player, { PlayerToggle } from '../components/Player.tsx'
import { getFavoriteSongs, type FavoriteSong } from '../favorites.ts'
import { db } from '../firebase.ts'
import { favoritesViews, getFavoritesFirst, type FavoritesView } from '../settings.ts'
import styles from './Favorites.module.css'
import { usePageTitle } from '../usePageTitle.ts'
import { usePlaylist } from '../usePlaylist.ts'

const perPage = 10

function crownCount(album: Album) {
  return album.favoriteSongs?.length ?? 0
}
function dateOf(album: Album) {
  return album.releaseDate ?? String(album.year)
}

export default function Favorites() {
  usePageTitle('Favorites')
  const { isOwner } = useAuth()
  // The address says what is showing, so it can be linked to: /favorites?show=albums
  const [params, setParams] = useSearchParams()
  // What I picked in Admin to show first. Null until it loads, so the page does not switch on people.
  const [first, setFirst] = useState<FavoritesView | null>(null)
  const views = [...favoritesViews].sort((a, b) => Number(b.id === first) - Number(a.id === first))
  const picked = views.find(({ id }) => id === params.get('show')) ?? views[0]
  const view: FavoritesView = picked.id
  const [albums, setAlbums] = useState<Album[] | null>(null)
  // As they load, which is by artist.
  const [byArtist, setByArtist] = useState<FavoriteSong[] | null>(null)
  const [sortBy, setSortBy] = useState<'title' | 'artist' | 'album'>('title')
  const [error, setError] = useState('')
  const [page, setPage] = useState(0)
  const top = useRef<HTMLDivElement>(null)

  useEffect(() => {
    // Without the setting, albums go first.
    if (db) getFavoritesFirst(db).then(setFirst, () => setFirst('albums'))
  }, [])

  useEffect(() => {
    if (!db) return
    listAlbums(db)
      .then((all) => {
        setAlbums(all)
        return getFavoriteSongs(all)
      })
      .then(setByArtist)
      .catch(() => setError('Something did not load. Try again in a minute.'))
  }, [])

  // By title mixes the artists together, like a real playlist.
  const songs =
    sortBy === 'artist'
      ? byArtist
      : (byArtist?.toSorted((a, b) =>
          sortBy === 'album' ? compareNames(a.album.title, b.album.title) : compareNames(a.title, b.title),
        ) ?? null)
  // Albums arrive sorted by artist, and stay that way when two are tied.
  const favoriteAlbums = albums?.filter((album) => album.favorite).sort((a, b) => crownCount(b) - crownCount(a))
  // Oldest first, like a walk through the years.
  const favoriteCovers = albums
    ?.filter((album) => album.favoriteCover && album.artworkUrl)
    .sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
  const playable = songs?.filter((song) => song.preview?.previewUrl) ?? []
  const { playingKey, play, nextSong, randomSong, songEnded, auto, setAuto, shuffle, setShuffle } = usePlaylist(playable)
  const playing = playable.find((song) => song.key === playingKey)
  // Apple's badge opens the song that's playing, or the first one until something is.
  const linked = playing ?? playable[0]
  const credit = <AppleCredit href={linked?.preview?.trackViewUrl ?? linked?.preview?.collectionViewUrl} />
  const playingPage = playing && songs ? Math.floor(songs.indexOf(playing) / perPage) : page

  // Only songs people pick, not the ones that play by themselves.
  function pick(song?: FavoriteSong) {
    if (song) countThing('song', `${song.title}, ${song.album.artist}`)
    play(song)
  }

  function pickRandom() {
    const song = randomSong()
    if (song) pick(song)
  }

  function show(next: FavoritesView) {
    setParams(next === first ? {} : { show: next }, { replace: true })
  }

  function turnTo(next: number) {
    show('songs')
    setPage(next)
    // Only when the player has scrolled off the top, as on phones. Otherwise the buttons would move
    // out from under the mouse.
    if (top.current && top.current.getBoundingClientRect().top < -150) top.current.scrollIntoView({ block: 'start' })
  }

  if (!first) {
    return (
      <div className={styles.page}>
        <h1>Bri's favorites</h1>
        {error ? <p role="alert">{error}</p> : <LoadingCD message="Loading favorites..." />}
      </div>
    )
  }

  return (
    <div className={styles.page}>
      {/* The title is the switch: "Bri's favorite", then the one that's picked. */}
      <div className={styles.head}>
        <h1>
          Bri's favorite<span className={styles.hidden}> {picked.label}</span>
        </h1>
        <div className={styles.switch} role="group" aria-label="Show">
          {views.map(({ id, label }) => (
            <button key={id} type="button" aria-pressed={view === id} onClick={() => show(id)}>
              {label.toLowerCase()}
            </button>
          ))}
        </div>
      </div>
      <p className={styles.intro}>
        {view === 'songs' && (
          <>
            The songs I play the most, from all over my collection. <small>(30-second previews)</small>
          </>
        )}
        {view === 'albums' && (
          <>
            The CDs I can play from start to finish. <strong>NO SKIPS!!!!!</strong>
          </>
        )}
        {view === 'covers' && 'The covers I could hang on my wall.'}
      </p>
      {error && <p role="alert">{error}</p>}
      {!(view === 'songs' ? songs : albums) && !error && <LoadingCD message="Loading favorites..." />}
      {view === 'songs' && songs?.length === 0 && <p>Bri is still picking favorites. Check back soon!</p>}
      <div ref={top} className={styles.top} />
      {/* Stays while music plays, so looking around does not stop it. */}
      {playable.length > 0 && (view === 'songs' || playing) && (
        <Player
          title={playing && censor(playing.title)}
          artist={playing?.album.artist}
          src={playing?.preview?.previewUrl}
          cover="crown"
          onPlay={() => pick(nextSong())}
          onEnded={songEnded}
          // The page never turns by itself, so this goes to the one with the song on it.
          onFind={() => turnTo(playingPage)}
          onShuffle={pickRandom}
        >
          <PlayerToggle on={auto} label="Autoplay" title="Play the next song by itself" onChange={setAuto} />
          <PlayerToggle on={shuffle} label="Shuffle" title="Play in a random order" onChange={setShuffle} />
        </Player>
      )}
      {/* With the songs, it goes under the list. */}
      {playing && view !== 'songs' && <div className={styles.source}>{credit}</div>}
      {view === 'songs' && songs && songs.length > 1 && (
        <div className={styles.sort}>
          <span aria-hidden="true">Sort by</span>
          <div className={`${bar.bar} ${bar.small}`} role="group" aria-label="Sort by">
            {(['title', 'artist', 'album'] as const).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-pressed={sortBy === choice}
                onClick={() => {
                  setSortBy(choice)
                  setPage(0)
                }}
              >
                {choice === 'title' ? 'Title' : choice === 'artist' ? 'Artist' : 'Album'}
              </button>
            ))}
          </div>
        </div>
      )}
      {view === 'songs' && songs && songs.length > 0 && (
        <div className={styles.pages}>
          <ol className={styles.songs} start={page * perPage + 1}>
            {songs.slice(page * perPage, (page + 1) * perPage).map((song) => {
              const { key, title, album, preview } = song
              const isPlaying = key === playingKey
              return (
                <li key={key} className={isPlaying ? styles.current : undefined}>
                  {album.artworkUrl ? (
                    <img loading="lazy" {...cover(album.artworkUrl, 200)} alt="" width={46} height={46} />
                  ) : (
                    <span className={styles.noCover} />
                  )}
                  <span className={styles.name}>
                    <span className={styles.song} title={censor(title)}>
                      <ExplicitTitle title={censor(title)} isExplicit={song.isExplicit} />
                    </span>
                    <small>
                      {album.artist}, <Link to={`/album/${album.id}`}>{album.title}</Link>
                    </small>
                  </span>
                  {preview?.previewUrl ? (
                    <button
                      type="button"
                      className={styles.play}
                      aria-label={`${isPlaying ? 'Stop' : 'Play'} ${censor(title)}`}
                      onClick={() => pick(isPlaying ? undefined : song)}
                    >
                      <svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
                        <path d={isPlaying ? 'M5 5h14v14H5z' : 'M7 4l14 8-14 8z'} />
                      </svg>
                    </button>
                  ) : (
                    <span className={styles.noPreview}>No preview</span>
                  )}
                </li>
              )
            })}
          </ol>
          {/* Every other page, unseen and in the same spot, so the list is always as tall as its
              tallest page and nothing jumps when it turns. No pictures, so nothing extra loads. */}
          {Array.from({ length: Math.ceil(songs.length / perPage) }, (_, other) => other)
            .filter((other) => other !== page)
            .map((other) => (
              <ul key={other} className={`${styles.songs} ${styles.unseen}`} aria-hidden="true">
                {songs.slice(other * perPage, (other + 1) * perPage).map(({ key, title, album, preview, isExplicit }) => (
                  <li key={key}>
                    <span className={styles.noCover} />
                    <span className={styles.name}>
                      <span className={styles.song}>
                        <ExplicitTitle title={censor(title)} isExplicit={isExplicit} />
                      </span>
                      <small>
                        {album.artist}, {album.title}
                      </small>
                    </span>
                    {preview?.previewUrl ? <span className={styles.play} /> : <span className={styles.noPreview}>No preview</span>}
                  </li>
                ))}
              </ul>
            ))}
        </div>
      )}
      {view === 'songs' && songs && (
        <div className={styles.end}>
          <Pager page={page} perPage={perPage} total={songs.length} name="Songs" onTurn={turnTo} />
          {playable.length > 0 && credit}
        </div>
      )}
      {view === 'albums' && favoriteAlbums?.length === 0 && <p>Bri is still picking favorite albums. Check back soon!</p>}
      {view === 'albums' && favoriteAlbums && favoriteAlbums.length > 0 && (
        <>
          <div className={styles.key}>
            <IconKey albums={favoriteAlbums} />
          </div>
          <ul className={styles.albums}>
            {favoriteAlbums.map((album) => (
              <li key={album.id}>
                <AlbumCard album={album} isOwner={isOwner} isBig />
                {crownCount(album) > 0 && (
                  <p className={styles.count}>
                    <Crown /> {crownCount(album)} favorite {crownCount(album) === 1 ? 'song' : 'songs'}
                  </p>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
      {view === 'covers' && favoriteCovers?.length === 0 && <p>Bri is still picking favorite covers. Check back soon!</p>}
      {view === 'covers' && favoriteCovers && favoriteCovers.length > 0 && (
        <ul className={styles.covers}>
          {favoriteCovers.map((album) => (
            <li key={album.id}>
              <Link to={`/album/${album.id}`}>
                <img loading="lazy" {...cover(album.artworkUrl, 600)} alt="" />
                <strong>{album.title}</strong>
                <span>
                  {album.artist}, {album.year}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
