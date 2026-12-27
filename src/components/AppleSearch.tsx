import { useState, type FormEvent } from 'react'
import { searchAlbums, type AppleAlbum } from '../apple.ts'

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
      <form onSubmit={search}>
        <label>
          Search Apple by artist and album, or paste an Apple Music album link <input required value={term} onChange={(e) => setTerm(e.target.value)} />
        </label>{' '}
        <button>Search</button>
      </form>
      <p>Apple's search leaves out explicit albums. For those, paste the link from music.apple.com.</p>
      <p role="status">{status}</p>
      <ul>
        {results.map((album) => (
          <li key={album.collectionId}>
            <button
              type="button"
              onClick={() => {
                onPick(album)
                setResults([])
                setStatus(`Filled in from ${album.collectionName}. Check it against your CD.`)
              }}
            >
              {album.artworkUrl100 && <img src={album.artworkUrl100} alt="" width={50} height={50} />}{' '}
              {album.collectionName} by {album.artistName}
              {album.releaseDate && ` (${album.releaseDate.slice(0, 4)})`}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}
