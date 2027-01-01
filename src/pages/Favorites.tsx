import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { listAlbums, type Album } from '../albums.ts'
import { compareNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import { censor } from '../censor.ts'
import AlbumCard from '../components/AlbumCard.tsx'
import { IconKey } from '../components/AlbumIcon.tsx'
import bar from '../components/SilverBar.module.css'
import buttons from '../components/Button.module.css'
import Crown from '../components/Crown.tsx'
import ExplicitTitle from '../components/ExplicitTitle.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import Player, { PlayerToggle } from '../components/Player.tsx'
import { getFavoriteSongs, type FavoriteSong } from '../favorites.ts'
import { db } from '../firebase.ts'
import { favoritesViews, getFavoritesFirst, type FavoritesView } from '../settings.ts'
import styles from './Favorites.module.css'
import { usePageTitle } from '../usePageTitle.ts'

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
  const view: FavoritesView = views.find(({ id }) => id === params.get('show'))?.id ?? views[0].id
  const [albums, setAlbums] = useState<Album[] | null>(null)
  // As they load, which is by artist.
  const [byArtist, setByArtist] = useState<FavoriteSong[] | null>(null)
  const [sortBy, setSortBy] = useState<'title' | 'artist' | 'album'>('title')
  const [error, setError] = useState('')
  const [playingKey, setPlayingKey] = useState<string | null>(null)
  const [auto, setAuto] = useState(true)
  const [shuffle, setShuffle] = useState(false)
  const [page, setPage] = useState(0)
  const top = useRef<HTMLDivElement>(null)
  // Songs heard since the music last stopped, so shuffle does not repeat any.
  const [heard, setHeard] = useState<string[]>([])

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
  // For the buttons. Missing while loading, and left off when there are none yet.
  const counts = { songs: songs?.length, albums: favoriteAlbums?.length, covers: favoriteCovers?.length }
  const playable = songs?.filter((song) => song.preview?.previewUrl) ?? []
  const playing = playable.find((song) => song.key === playingKey)
  const pages = Math.ceil((songs?.length ?? 0) / perPage)
  // The page never turns by itself. A link offers to show the song when it is on another one.
  const playingPage = playing && songs ? Math.floor(songs.indexOf(playing) / perPage) : page

  function play(song?: FavoriteSong) {
    setPlayingKey(song?.key ?? null)
    setHeard(song ? [...heard, song.key] : [])
  }

  function show(next: FavoritesView) {
    setParams(next === first ? {} : { show: next }, { replace: true })
  }

  // Keeps the player in view, since these buttons are at the bottom.
  function turnTo(next: number) {
    show('songs')
    setPage(next)
    top.current?.scrollIntoView({ block: 'start' })
  }

  // The song after this one, or undefined when there are none left.
  function nextSong() {
    if (!shuffle) return playable[playable.findIndex((song) => song.key === playingKey) + 1]
    const left = playable.filter((song) => song.key !== playingKey && !heard.includes(song.key))
    return left[Math.floor(Math.random() * left.length)]
  }

  function playRandom() {
    // Leave out the current song, so every click plays something new.
    const choices = playable.filter((song) => song.key !== playingKey)
    if (choices.length) play(choices[Math.floor(Math.random() * choices.length)])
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
      <h1>Bri's favorites</h1>
      <div className={`${bar.bar} ${styles.switch}`} role="group" aria-label="Show">
        {views.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={view === id} onClick={() => show(id)}>
            {label}
            {counts[id] ? <span className={bar.badge}>{counts[id]}</span> : null}
          </button>
        ))}
      </div>
      <p className={styles.intro}>
        {view === 'songs' && 'The songs I play the most, from all over my collection. Press play and let it run!'}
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
          // With nothing playing, "next" is the first song, or a random one when shuffling.
          onPlay={() => play(nextSong())}
          onEnded={() => play(auto ? nextSong() : undefined)}
          onShuffle={playRandom}
        >
          <PlayerToggle on={auto} label="Autoplay" title="Play the next song by itself" onChange={setAuto} />
          <PlayerToggle on={shuffle} label="Shuffle" title="Play in a random order" onChange={setShuffle} />
        </Player>
      )}
      {playing && (view !== 'songs' || playingPage !== page) && (
        <p className={styles.find}>
          <button type="button" onClick={() => turnTo(playingPage)}>
            Show the song that's playing
          </button>
        </p>
      )}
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
        <ol className={styles.songs} start={page * perPage + 1}>
          {songs.slice(page * perPage, (page + 1) * perPage).map((song) => {
            const { key, title, album, preview } = song
            const isPlaying = key === playingKey
            return (
              <li key={key} className={isPlaying ? styles.current : undefined}>
                {album.artworkUrl ? (
                  <img src={album.artworkUrl.replace('100x100bb', '200x200bb')} alt="" width={46} height={46} loading="lazy" />
                ) : (
                  <span className={styles.noCover} />
                )}
                <span className={styles.name}>
                  <ExplicitTitle title={censor(title)} isExplicit={preview?.trackExplicitness === 'explicit'} />
                  <small>
                    {album.artist}, <Link to={`/album/${album.id}`}>{album.title}</Link>
                  </small>
                </span>
                {preview?.previewUrl ? (
                  <button
                    type="button"
                    className={styles.play}
                    aria-label={`${isPlaying ? 'Stop' : 'Play'} ${censor(title)}`}
                    onClick={() => play(isPlaying ? undefined : song)}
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
      )}
      {view === 'songs' && songs && pages > 1 && (
        <nav className={styles.pages} aria-label="Pages of songs">
          <button type="button" className={buttons.silver} disabled={page === 0} onClick={() => turnTo(page - 1)}>
            Previous
          </button>
          <span role="status">
            Songs {page * perPage + 1} to {Math.min((page + 1) * perPage, songs.length)} of {songs.length}
          </span>
          <button type="button" className={buttons.silver} disabled={page === pages - 1} onClick={() => turnTo(page + 1)}>
            Next
          </button>
        </nav>
      )}
      {view === 'songs' && playable.length > 0 && <p className={styles.source}>30-second previews from Apple Music</p>}
      {view === 'albums' && favoriteAlbums?.length === 0 && <p>Bri is still picking favorite albums. Check back soon!</p>}
      {view === 'albums' && favoriteAlbums && favoriteAlbums.length > 0 && (
        <>
          <IconKey albums={favoriteAlbums} />
          <ul className={styles.albums}>
            {favoriteAlbums.map((album) => (
              <li key={album.id}>
                <AlbumCard album={album} isOwner={isOwner} />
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
                <img src={album.artworkUrl.replace('100x100bb', '600x600bb')} alt="" loading="lazy" />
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
