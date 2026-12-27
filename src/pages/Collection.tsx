import { useState, useEffect } from 'react'
import { listAlbums, type Album } from '../albums.ts'
import { db } from '../firebase.ts'
import AlbumCard from '../components/AlbumCard.tsx'



export default function Collection() {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [error, setError] = useState('')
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

  return (
    <>
      <h1> BriListens</h1>
      {error && <p role="alert">{error}</p>}
      {albums === null && !error && <p>Loading albums...</p>}
      {albums?.length === 0 && <p> No albums yet.</p>}

      <ul>
        {albums?.map((album) => (

          <li key={album.id}>
           <AlbumCard album={album} />
          </li>

        ))}
      </ul>
    </>
  )
}