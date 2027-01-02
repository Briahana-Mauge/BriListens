import { useState, useEffect, useRef } from 'react'
import { useLocation, useSearchParams } from 'react-router'
import { decadeOf } from '../stats.ts'
import { countThing } from '../analytics.ts'
import { albumNumberName, genreNames, labelNames, listAlbums, specialties, type Album } from '../albums.ts'
import { artistNames, compareArtists, compareNames, hasWords, letterOf, otherArtistNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import { db } from '../firebase.ts'
import AlbumCard from '../components/AlbumCard.tsx'
import AlbumRow from '../components/AlbumRow.tsx'
import { IconKey } from '../components/AlbumIcon.tsx'
import Pager from '../components/Pager.tsx'
import LetterBar from '../components/LetterBar.tsx'
import SizePicker from '../components/SizePicker.tsx'
import { savedPages, savedSize, type CoverSize } from '../coverSize.ts'
import CollectionFilters, { type Filter } from '../components/CollectionFilters.tsx'
import styles from './Collection.module.css'
import tips from '../components/Tip.module.css'
import { getArtistPairs, relatedTo, type ArtistPair } from '../related.ts'
import { useColumns } from '../useColumns.ts'
import { usePageTitle } from '../usePageTitle.ts'

// About how many albums go on a page, rounded up to fill the last row.
const pageSizes: Record<CoverSize, number> = { small: 28, medium: 20, large: 20, list: 40 }


// What was searched and picked, for each visit to this page in the browser's history. Going back
// from an album brings it all back. A new visit, such as from the menu, starts fresh.
interface Picks {
  genre: string
  year: string
  artist: string
  label: string
  number: string
  specialty: string
  sortBy: string
  search: string
  letter: string
  turned: Turned
}
// The first album on the page they turned to, and the picks it goes with. Changing any of those
// starts again from the first page.
interface Turned {
  picks: string
  start: number
}
const remembered = new Map<string, Picks>()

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
  usePageTitle()
  const { isOwner } = useAuth()
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
  // The charts on /stats link here with one picked, such as /?artist=Brandy or /?year=2000s
  const [params, setParams] = useSearchParams()
  const { key } = useLocation()
  const [before] = useState(() => remembered.get(key))
  const [genre, setGenre] = useState(before?.genre ?? params.get('genre') ?? '')
  const [year, setYear] = useState(before?.year ?? params.get('year') ?? '')
  const [artist, setArtist] = useState(before?.artist ?? params.get('artist') ?? '')
  const [label, setLabel] = useState(before?.label ?? params.get('label') ?? '')
  const [number, setNumber] = useState(before?.number ?? '')
  const [specialty, setSpecialty] = useState(before?.specialty ?? '')
  const [sortBy, setSortBy] = useState(before?.sortBy ?? '')
  const [search, setSearch] = useState(before?.search ?? '')
  const [letter, setLetter] = useState(before?.letter ?? '')
  const [size, setSize] = useState(savedSize)
  const [hasPages, setHasPages] = useState(savedPages)
  const [turned, setTurned] = useState<Turned>(before?.turned ?? { picks: '', start: 0 })
  const [grid, columns] = useColumns(`${size} ${albums === null}`)
  const top = useRef<HTMLDivElement>(null)
  const [pairs, setPairs] = useState<ArtistPair[] | null>(null)

  useEffect(() => {
    remembered.set(key, { genre, year, artist, label, number, specialty, sortBy, search, letter, turned })
  }, [key, genre, year, artist, label, number, specialty, sortBy, search, letter, turned])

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

  // Only asked for once someone picks an artist, because most visits never need it.
  const needsPairs = artist !== '' && pairs === null
  useEffect(() => {
    if (!db || !needsPairs) return
    getArtistPairs(db).then(setPairs, console.error)
  }, [needsPairs])

  const otherNames = otherArtistNames(albums ?? [])
  const namesOf = (album: Album) => otherNames.filter((other) => artistNames(album).includes(other.artist)).map((other) => other.name)

  // A search for something I don't have. Waits until they stop typing. Leaves out anything that
  // could be an email address.
  const wanted = search.trim().toLowerCase()
  const isMissing =
    wanted.length > 2 && !wanted.includes('@') && Boolean(albums?.length) && !albums?.some((album) => matchesSearch(album, search, namesOf(album)))
  useEffect(() => {
    if (!isMissing) return
    const wait = setTimeout(() => countThing('missing', wanted), 1500)
    return () => clearTimeout(wait)
  }, [isMissing, wanted])

  const genres = [...new Set(albums?.flatMap(genreNames))].sort()
  // Whole decades first, then single years.
  const years = [...new Set(albums?.map((album) => decadeOf(album.year)))].sort()
    .concat([...new Set(albums?.map((album) => String(album.year)))].sort())
  const artists = [...new Set([...(albums?.flatMap(artistNames) ?? []), ...otherNames.map(({ name }) => name)])].sort(compareNames)
  const artistNotes = new Map(otherNames.map(({ name, artist: filedUnder }) => [name, filedUnder]))
  // Picking "Lil' Romeo" shows everything filed under Romeo Miller.
  const wantedArtist = artistNotes.get(artist) ?? artist

  const labels = [...new Set(albums?.flatMap(labelNames))].sort(compareNames)

  // Sorted by the number itself, so 10th comes after 9th.
  const numbers = [...new Set(albums?.flatMap((album) => album.albumNumber ?? []))].sort((a, b) => a - b).map(albumNumberName)
  const usedSpecialties = [...new Set(albums?.flatMap(specialties))].sort()

  const matching = albums?.filter((album) =>
    (genre === '' || genreNames(album).includes(genre)) &&
    (year === '' || String(album.year) === year || decadeOf(album.year) === year) &&
    (artist === '' || artistNames(album).includes(wantedArtist)) &&
    (label === '' || labelNames(album).includes(label)) &&
    (number === '' || (album.albumNumber !== undefined && albumNumberName(album.albumNumber) === number)) &&
    (specialty === '' || specialties(album).includes(specialty)) &&
    matchesSearch(album, search, namesOf(album))
  )
  // The letters go with A to Z order, by album or by artist. By release date, there are none.
  const byAlbum = sortBy.startsWith('Album')
  const byDate = sortBy.endsWith('release')
  const letterFor = (album: Album) => letterOf(byAlbum ? album.title : artistNames(album)[0])
  // Letters with something in them, after the other filters.
  const letters = byDate ? [] : [...new Set(matching?.map(letterFor))].sort()
  // Goes back to everyone if the other filters leave nothing under the picked letter.
  const pickedLetter = letters.includes(letter) ? letter : ''
  const visibleAlbums = matching?.filter((album) => !pickedLetter || letterFor(album) === pickedLetter).sort((a, b) => {
    if (sortBy === 'Latest release') return dateOf(b).localeCompare(dateOf(a))
    if (sortBy === 'Earliest release') return dateOf(a).localeCompare(dateOf(b))
    if (sortBy === 'Album A to Z') return compareNames(a.title, b.title)
    if (sortBy === 'Album Z to A') return compareNames(b.title, a.title)
    if (sortBy === 'Artist Z to A') return compareArtists(b, a)
    return 0
  })
  const perPage = hasPages ? Math.ceil(pageSizes[size] / columns) * columns : Math.max(1, visibleAlbums?.length ?? 0)
  const picks = [genre, year, artist, label, number, specialty, sortBy, search, pickedLetter].join('|')
  // Keeps the same albums in view when the size or the window changes, even though the pages do.
  const start = turned.picks === picks && turned.start < (visibleAlbums?.length ?? 0) ? turned.start : 0
  // So picking a letter and then All starts from the first page, not the one from before.
  if (albums && turned.start > 0 && turned.picks !== picks) setTurned({ picks, start: 0 })
  const page = Math.floor(start / perPage)

  function turnTo(next: number) {
    setTurned({ picks, start: next * perPage })
    // From the buttons at the bottom to the first album on the new page.
    top.current?.scrollIntoView({ block: 'start' })
  }

  // Takes a link's filter out of the address once the filters change, so a refresh does not bring it back.
  const change = (set: (value: string) => void) => (value: string) => {
    set(value)
    if (params.size > 0) setParams({}, { replace: true })
  }

  const filters: Filter[] = [
    { label: 'Genre', allLabel: 'All genres', value: genre, options: genres, onChange: change(setGenre) },
    { label: 'Year', allLabel: 'All years', value: year, options: years, onChange: change(setYear) },
    { label: 'Artist', allLabel: 'All artists', value: artist, options: artists, notes: artistNotes, onChange: change(setArtist) },
    { label: 'Label', allLabel: 'All labels', value: label, options: labels, onChange: change(setLabel) },
    { label: 'Album number', allLabel: 'All numbers', value: number, options: numbers, onChange: change(setNumber) },
    { label: 'Specialty', allLabel: 'All CDs', value: specialty, options: usedSpecialties, onChange: change(setSpecialty) },
  ]

  function clearFilters() {
    setGenre('')
    setYear('')
    setArtist('')
    setLabel('')
    setNumber('')
    setSpecialty('')
    setSearch('')
    setLetter('')
    if (params.size > 0) setParams({}, { replace: true })
  }
  const related = artist && albums && pairs ? relatedTo([wantedArtist], albums, pairs) : []

  return (
    <>
      <h1 className={styles.hidden}>Bri's CD collection</h1>
      <p className={styles.intro}>
        Take a look through my ever-growing collection and play a few previews. You just might find your next favorite
        song, album, or artist!
      </p>
      {/* Holds its spot while the albums load, so nothing gets pushed down. */}
      {albums === null && !error && <p className={styles.count}>&nbsp;</p>}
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
          options: ['Artist Z to A', 'Album A to Z', 'Album Z to A', 'Latest release', 'Earliest release'],
          onChange: (value) => {
            setSortBy(value)
            // J for JoJo is not J for an album, so a new order starts from all of them.
            if (value.startsWith('Album') !== byAlbum || value.endsWith('release')) setLetter('')
          },
        }}
        onClear={clearFilters}
        letters={letters.length > 1 && <LetterBar by={byAlbum ? 'Albums' : 'Artists'} letters={letters} picked={pickedLetter} onPick={setLetter} />}
        isLetterPicked={pickedLetter !== ''}
      />

      {error && <p role="alert">{error}</p>}
      {albums === null && !error && <p className={styles.loading}>Loading albums...</p>}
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
      {related.length > 0 && (
        <p className={styles.related}>
          Related artists:
          {related.map(({ name, why }) => (
            <button
              key={name}
              type="button"
              className={tips.tip}
              data-tip={why}
              aria-description={why}
              onClick={() => {
                // Starts over, so an old filter does not hide them.
                clearFilters()
                setArtist(name)
              }}
            >
              {name}
            </button>
          ))}
        </p>
      )}
      {visibleAlbums && visibleAlbums.length > 0 && (
        <div className={styles.tools} ref={top}>
          <IconKey albums={visibleAlbums} />
          <SizePicker
            size={size}
            onPick={setSize}
            hasPages={hasPages}
            onPages={(on) => {
              setHasPages(on)
              setTurned({ picks, start: 0 })
            }}
          />
        </div>
      )}
      <ul ref={grid} className={size === 'list' ? styles.list : `${styles.grid} ${styles[size]}`}>
        {visibleAlbums?.slice(page * perPage, (page + 1) * perPage).map((album, index) => (

          <li key={album.id}>
            {size === 'list' ? (
              <AlbumRow album={album} isOwner={isOwner} />
            ) : (
              <AlbumCard album={album} isOwner={isOwner} isFirst={index < 4} isBig={size === 'large'} />
            )}
          </li>

        ))}
      </ul>
      <Pager page={page} perPage={perPage} total={visibleAlbums?.length ?? 0} name="Albums" onTurn={turnTo} />
    </>
  )
}