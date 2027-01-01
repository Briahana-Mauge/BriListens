import { useState, type FormEvent } from 'react'
import { searchAlbums, type AppleAlbum } from '../apple.ts'
import type { PickedAlbum } from '../suggestions.ts'
import buttons from './Button.module.css'
import FlatCover from './FlatCover.tsx'
import styles from './AlbumPicker.module.css'

interface Props {
  album: PickedAlbum | null
  onChange: (album: PickedAlbum | null) => void
}

// Finds an album on Apple Music, or lets people type it in when Apple does not have it.
export default function AlbumPicker({ album, onChange }: Props) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<AppleAlbum[]>([])
  const [status, setStatus] = useState('')
  const [typing, setTyping] = useState(false)

  async function search(event: FormEvent) {
    event.preventDefault()
    setResults([])
    setStatus('Searching...')
    try {
      const found = await searchAlbums(term)
      setResults(found)
      setStatus(found.length ? 'Pick the one you mean.' : 'Nothing found. Check the spelling, or type it in yourself.')
    } catch {
      setStatus('The search did not work. Try again in a minute, or type it in yourself.')
    }
  }

  function pick(found: AppleAlbum) {
    onChange({
      title: found.collectionName,
      artist: found.artistName,
      artworkUrl: found.artworkUrl100,
      itunesCollectionId: found.collectionId,
    })
    setResults([])
    setStatus('')
  }

  if (album && !typing) {
    return (
      <div className={styles.picked}>
        <FlatCover album={album} size={88} />
        <p>
          <strong>{album.title}</strong>
          {album.artist}
        </p>
        <button type="button" className={buttons.silver} onClick={() => onChange(null)}>
          Change
        </button>
      </div>
    )
  }

  if (typing) {
    const typed = album ?? { title: '', artist: '' }
    return (
      <div className={styles.typed}>
        <label>
          Album
          <input maxLength={200} value={typed.title} onChange={(event) => onChange({ ...typed, title: event.target.value })} />
        </label>
        <label>
          Artist
          <input maxLength={200} value={typed.artist} onChange={(event) => onChange({ ...typed, artist: event.target.value })} />
        </label>
        <button
          type="button"
          className={buttons.link}
          onClick={() => {
            setTyping(false)
            onChange(null)
          }}
        >
          Search for it instead
        </button>
      </div>
    )
  }

  return (
    <>
      <form className={styles.search} onSubmit={search}>
        <label>
          Search by album and artist
          <input required value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        <button className={buttons.silver}>Search</button>
      </form>
      <p role="status" className={styles.status}>
        {status}
      </p>
      {results.length > 0 && (
        <ul className={styles.results}>
          {results.map((found) => (
            <li key={found.collectionId}>
              <button type="button" onClick={() => pick(found)}>
                {found.artworkUrl100 && <img src={found.artworkUrl100} alt="" width={52} height={52} />}
                <span>
                  <strong>{found.collectionName}</strong>
                  {found.artistName}
                  {found.releaseDate && `, ${found.releaseDate.slice(0, 4)}`}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <button
        type="button"
        className={`${buttons.link} ${styles.cannotFind}`}
        onClick={() => {
          setTyping(true)
          setResults([])
          setStatus('')
        }}
      >
        Can't find it? Type it in
      </button>
    </>
  )
}
