import { useState, useEffect } from 'react'
import { albumNumberName, genreNames, labelNames, listAlbums, specialties, type Album } from '../albums.ts'
import { artistNames, compareArtists, compareNames, hasWords, otherArtistNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import AlbumCard from '../components/AlbumCard.tsx'
import { IconKey } from '../components/AlbumIcon.tsx'
import CollectionFilters, { type Filter } from '../components/CollectionFilters.tsx'
import styles from './Collection.module.css'



function dateOf(album: Album) {
  return album.releaseDate ?? String(album.year)
}
function matchesSearch(album: Album, search: string, otherNames: string[]) {
  // Six or more digits also searches the UPC, ignoring spaces and leading zeros.
  const digits = search.replace(/[\s-]/g, '')
  if (/^\d{6,}$/.test(digits) && album.upc?.includes(digits.replace(/^0+/, ''))) return true
  return hasWords([album.title, album.artist, ...artistNames(album), ...otherNames].join(' '), search)
}


export default function Collection() {
  const { isOwner } = useAuth()
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
  const [genre, setGenre] = useState('')
  const [year, setYear] = useState('')
  const [artist, setArtist] = useState('')
  const [label, setLabel] = useState('')
  const [number, setNumber] = useState('')
  const [specialty, setSpecialty] = useState('')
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

  const genres = [...new Set(albums?.flatMap(genreNames))].sort()
  const years = [...new Set(albums?.map((album) => album.year))].sort()
  const otherNames = otherArtistNames(albums ?? [])
  const artists = [...new Set([...(albums?.flatMap(artistNames) ?? []), ...otherNames.map(({ name }) => name)])].sort(compareNames)
  const artistNotes = new Map(otherNames.map(({ name, artist: filedUnder }) => [name, filedUnder]))
  // Picking "Lil' Romeo" shows everything filed under Romeo Miller.
  const wantedArtist = artistNotes.get(artist) ?? artist

  const labels = [...new Set(albums?.flatMap(labelNames))].sort(compareNames)

  // Sorted by the number itself, so 10th comes after 9th.
  const numbers = [...new Set(albums?.flatMap((album) => album.albumNumber ?? []))].sort((a, b) => a - b).map(albumNumberName)
  const usedSpecialties = [...new Set(albums?.flatMap(specialties))].sort()

  const visibleAlbums = albums?.filter((album) =>
    (genre === '' || genreNames(album).includes(genre)) &&
    (year === '' || String(album.year) === year) &&
    (artist === '' || artistNames(album).includes(wantedArtist)) &&
    (label === '' || labelNames(album).includes(label)) &&
    (number === '' || (album.albumNumber !== undefined && albumNumberName(album.albumNumber) === number)) &&
    (specialty === '' || specialties(album).includes(specialty)) &&
    matchesSearch(
      album,
      search,
      otherNames.filter((other) => artistNames(album).includes(other.artist)).map((other) => other.name),
    )
  ).sort((a, b) => {
    if (sortBy === 'Newest release') return dateOf(b).localeCompare(dateOf(a))
    if (sortBy === 'Oldest release') return dateOf(a).localeCompare(dateOf(b))
    if (sortBy === 'Title A to Z') return compareNames(a.title, b.title)
    if (sortBy === 'Title Z to A') return compareNames(b.title, a.title)
    if (sortBy === 'Artist Z to A') return compareArtists(b, a)
    return 0
  })
  const filters: Filter[] = [
    { label: 'Genre', allLabel: 'All genres', value: genre, options: genres, onChange: setGenre },
    { label: 'Year', allLabel: 'All years', value: year, options: years, onChange: setYear },
    { label: 'Artist', allLabel: 'All artists', value: artist, options: artists, notes: artistNotes, onChange: setArtist },
    { label: 'Label', allLabel: 'All labels', value: label, options: labels, onChange: setLabel },
    { label: 'Album number', allLabel: 'All numbers', value: number, options: numbers, onChange: setNumber },
    { label: 'Specialty', allLabel: 'All CDs', value: specialty, options: usedSpecialties, onChange: setSpecialty },
  ]

  function clearFilters() {
    setGenre('')
    setYear('')
    setArtist('')
    setLabel('')
    setNumber('')
    setSpecialty('')
    setSearch('')
  }
  return (
    <>
      <h1 className={styles.hidden}>Bri's CD collection</h1>
      <p className={styles.intro}>
        Take a look through my ever-growing collection and play a few previews. You just might find your next favorite
        song, album, or artist!
      </p>
      {albums && albums.length > 0 && (
        <p className={styles.count}>
          <strong>{albums.length} albums</strong> in the collection, and counting!
        </p>
      )}
      <CollectionFilters
        search={search}
        onSearch={setSearch}
        filters={filters}
        sort={{
          label: 'Sort by',
          allLabel: 'Artist A to Z',
          value: sortBy,
          options: ['Artist Z to A', 'Title A to Z', 'Title Z to A', 'Newest release', 'Oldest release'],
          onChange: setSortBy,
        }}
        onClear={clearFilters}
      />

      {error && <p role="alert">{error}</p>}
      {albums === null && !error && <p>Loading albums...</p>}
      {albums?.length === 0 && <p> No albums yet.</p>}
      {albums && albums.length > 0 && visibleAlbums?.length === 0 && <p>No albums match the current filters.</p>}

      {/* Always here, so screen readers announce it when it changes. */}
      <p className={styles.showing} role="status">
        {albums && visibleAlbums && visibleAlbums.length > 0 && visibleAlbums.length < albums.length && (
          <>
            Showing <strong>{visibleAlbums.length}</strong> of {albums.length} albums
          </>
        )}
      </p>
      <IconKey albums={visibleAlbums ?? []} />
      <ul className={styles.grid}>
        {visibleAlbums?.map((album) => (

          <li key={album.id}>
            <AlbumCard album={album} isOwner={isOwner} />
          </li>

        ))}
      </ul>
    </>
  )
}