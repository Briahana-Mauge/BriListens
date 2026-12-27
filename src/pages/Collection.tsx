import { useState, useEffect } from 'react'
import { listAlbums, type Album } from '../albums.ts'
import { db } from '../firebase.ts'
import AlbumCard from '../components/AlbumCard.tsx'



export default function Collection() {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [genre, setGenre] = useState('')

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
  const visibleAlbums = albums?.filter((album) => (!favoritesOnly || album.favorite) && (genre === '' || album.genre === genre))

  return (
    <>
      <h1> BriListens</h1>
      {error && <p role="alert">{error}</p>}
      {albums === null && !error && <p>Loading albums...</p>}
      {albums?.length === 0 && <p> No albums yet.</p>}
      {albums && albums.length > 0 && visibleAlbums?.length === 0 && <p>No albums match the current filters.</p>}
     
      <div>
        <label>
          <input
            type="checkbox"
            checked={favoritesOnly}
            onChange={(event) => setFavoritesOnly(event.target.checked)}
          />
          View Bri's Favorite Albums
        </label>
      </div>

      <div>
        <label>
          Genre: {' '}
          <select value={genre} onChange={(event) => setGenre(event.target.value)}>
            <option value="">All genres</option>{genres.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label >
      </div>

      <ul>
        {visibleAlbums?.map((album) => (

          <li key={album.id}>
            <AlbumCard album={album} />
          </li>

        ))}
      </ul>
    </>
  )
}