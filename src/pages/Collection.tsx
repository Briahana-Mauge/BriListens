import { useState, useEffect } from 'react'
import { albumNumberName, albumTypes, labelNames, listAlbums, type Album } from '../albums.ts'
import { db } from '../firebase.ts'
import AlbumCard from '../components/AlbumCard.tsx'
import FilterSelect from '../components/FilterSelect.tsx'
import buttons from '../components/Button.module.css'
import styles from './Collection.module.css'



// The names a CD goes under in the artist filter. Most CDs have just one.
function artistNames(album: Album) {
  return album.filterArtists ?? [album.artist]
}
function dateOf(album: Album) {
  return album.releaseDate ?? String(album.year)
}
function matchesSearch(album: Album, search: string) {
  // Six or more digits also searches the UPC, ignoring spaces and leading zeros.
  const digits = search.replace(/[\s-]/g, '')
  if (/^\d{6,}$/.test(digits) && album.upc?.includes(digits.replace(/^0+/, ''))) return true
  return `${album.title} ${album.artist}`.toLowerCase().includes(search.trim().toLowerCase())
}
function compareNames(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true })
}


export default function Collection() {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [genre, setGenre] = useState('')
  const [year, setYear] = useState('')
  const [artist, setArtist] = useState('')
  const [label, setLabel] = useState('')
  const [type, setType] = useState('')
  const [sortBy, setSortBy] = useState('')
  const [search, setSearch] = useState('')

  useEffect(() => {
    const fetchAlbums = async () => {
      if (!db) {
        setError("Could not connect to database")
        return
      }
      try {
        const albumsList = await listAlbums(db)
        setAlbums(albumsList)
      } catch {
        setError("Failed to fetch albums")
      }
    }

    fetchAlbums()
  }, [])

  const genres = [...new Set(albums?.map((album) => album.genre))].sort()
  const years = [...new Set(albums?.map((album) => album.year))].sort()
  const artists = [...new Set(albums?.flatMap((album) => artistNames(album)))].sort()

  const labels = [...new Set(albums?.flatMap(labelNames))].sort(compareNames)

  // Debut first, then Sophomore, 3rd, and so on, with the other types last.
  const usedTypes = new Set(albums?.flatMap(albumTypes))
  const highestNumber = Math.max(0, ...(albums?.map((album) => album.albumNumber ?? 0) ?? []))
  const types = [
    ...Array.from({ length: highestNumber }, (_, index) => albumNumberName(index + 1)),
    'Joint album',
    'Compilation',
    'Soundtrack',
    'Holiday',
  ].filter((name) => usedTypes.has(name))

  const visibleAlbums = albums?.filter((album) =>
    (!favoritesOnly || album.favorite) &&
    (genre === '' || album.genre === genre) &&
    (year === '' || String(album.year) === year) &&
    (artist === '' || artistNames(album).includes(artist)) &&
    (label === '' || labelNames(album).includes(label)) &&
    (type === '' || albumTypes(album).includes(type)) &&
    matchesSearch(album, search)
  ).sort((a, b) => {
    if (sortBy === 'Newest release') return dateOf(b).localeCompare(dateOf(a))
    if (sortBy === 'Oldest release') return dateOf(a).localeCompare(dateOf(b))
    if (sortBy === 'Title A to Z') return compareNames(a.title, b.title)
    if (sortBy === 'Title Z to A') return compareNames(b.title, a.title)
    if (sortBy === 'Artist Z to A') return compareNames(b.artist, a.artist)
    return 0
  })
  function clearFilters() {
    setFavoritesOnly(false)
    setGenre('')
    setYear('')
    setArtist('')
    setLabel('')
    setType('')
    setSearch('')
  }
  return (
    <>
      <h1 className={styles.hidden}>Bri's CD collection</h1>
      <p className={styles.intro}>
        Take a look through my ever-growing collection and play a few previews. You just might find your next favorite
        song, album, or artist!
      </p>
      <section className={styles.filters} aria-label="Filters">
        <label className={styles.search}>
          Search by title, artist, or UPC
          <input
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        <label className={favoritesOnly ? `${styles.favorites} ${styles.on}` : styles.favorites}>
          <input
            type="checkbox"
            checked={favoritesOnly}
            onChange={(event) => setFavoritesOnly(event.target.checked)}
          />
          View Bri's Favorite Albums
        </label>

        <FilterSelect
          label="Genre"
          allLabel="All genres"
          value={genre}
          options={genres}
          onChange={setGenre}
        />
        <FilterSelect
          label="Year"
          allLabel="All years"
          value={year}
          options={years}
          onChange={setYear}
        />
        <FilterSelect
          label="Artist"
          allLabel="All artists"
          value={artist}
          options={artists}
          onChange={setArtist}
        />
        <FilterSelect
          label="Label"
          allLabel="All labels"
          value={label}
          options={labels}
          onChange={setLabel}
        />
        <FilterSelect
          label="Album type"
          allLabel="All types"
          value={type}
          options={types}
          onChange={setType}
        />
        <FilterSelect
          label="Sort by"
          allLabel="Artist A to Z"
          value={sortBy}
          options={['Artist Z to A', 'Title A to Z', 'Title Z to A', 'Newest release', 'Oldest release']}
          onChange={setSortBy}
        />
        <button type="button" className={buttons.silver} onClick={clearFilters}>
          Clear filters
        </button>
      </section>

      {error && <p role="alert">{error}</p>}
      {albums === null && !error && <p>Loading albums...</p>}
      {albums?.length === 0 && <p> No albums yet.</p>}
      {albums && albums.length > 0 && visibleAlbums?.length === 0 && <p>No albums match the current filters.</p>}

      <ul className={styles.grid}>
        {visibleAlbums?.map((album) => (

          <li key={album.id}>
            <AlbumCard album={album} />
          </li>

        ))}
      </ul>
    </>
  )
}