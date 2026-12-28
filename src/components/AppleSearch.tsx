import { useState, type FormEvent } from 'react'
import { searchAlbums, type AppleAlbum } from '../apple.ts'
import styles from './AppleSearch.module.css'

export default function AppleSearch({ onPick }: { onPick: (album: AppleAlbum) => void }) {
  const [term, setTerm] = useState('')
  const [results, setResults] = useState<AppleAlbum[]>([])
  const [status, setStatus] = useState('')

  async function search(event: FormEvent) {
    event.preventDefault()
    setResults([])
    setStatus('Searching...')
    try {
      const found = await searchAlbums(term)
      setResults(found)
      setStatus(found.length ? 'Pick an album to fill in the form.' : 'Nothing found. You can type the details in below.')
    } catch {
      setStatus('The search did not work. Try again in a minute, or type the details in below.')
    }
  }

  return (
    <>
      <form className={styles.search} onSubmit={search}>
        <label>
          Search by artist and album
          <input required value={term} onChange={(e) => setTerm(e.target.value)} />
        </label>
        <button>Search</button>
      </form>
      <p className={styles.hint}>Include the artist's name to find explicit versions. A UPC or an Apple Music album link works here too.</p>
      <p role="status" className={styles.status}>{status}</p>
      <ul className={styles.results}>
        {results.map((album) => (
          <li key={album.collectionId}>
            <button
              type="button"
              className={styles.result}
              onClick={() => {
                onPick(album)
                setResults([])
                setStatus(`Filled in from ${album.collectionName}. Check it against your CD.`)
              }}
            >
              {album.artworkUrl100 && <img src={album.artworkUrl100} alt="" width={56} height={56} />}
              <span className={styles.name}>
                {album.collectionName}
                <small>
                  {album.artistName}
                  {album.releaseDate && `, ${album.releaseDate.slice(0, 4)}`}
                  {album.trackCount && `, ${album.trackCount} ${album.trackCount === 1 ? 'song' : 'songs'}`}
                </small>
              </span>
              {album.collectionExplicitness === 'explicit' && <span className={styles.explicit}>Explicit</span>}
              {album.collectionExplicitness === 'cleaned' && <span className={styles.clean}>Clean</span>}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
