import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { getAlbum, type Album as AlbumData } from '../albums.ts'
import CrownRating from '../components/CrownRating.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import TrackList from '../components/TrackList.tsx'
import { db } from '../firebase.ts'

export default function Album() {
  const { id } = useParams()
  const [album, setAlbum] = useState<AlbumData | null | undefined>(undefined)
  const [error, setError] = useState('')

  useEffect(() => {
    const fetchAlbum = async () => {
      if (!db || !id) {
        setError("Could not retrieve album data")
        return
      }
      try {
        const albumsList = await getAlbum(db, id)
        setAlbum(albumsList)
      } catch (err) {
        console.error(err)
        setError("Failed to fetch album")
      }
    }

    fetchAlbum()
  }, [id])

  return (
    <>
      {error && <p role="alert">{error}</p>}
      {album === undefined && !error && <LoadingCD message="Loading album..." />}
      {album === null && <p>We couldn't find that CD in Bri's collection.</p>}
      {album && (
        <>
          {album.artworkUrl && (
            <img src={album.artworkUrl.replace('100x100bb', '600x600bb')} alt="" width={300} height={300} />
          )}
          <h1>{album.title}</h1>
          <p>{album.artist}</p>
          <p>
            {album.year} · {album.genre}
          </p>
          {album.edition && <p>{album.edition}</p>}
          {album.myRating && <p>Bri's rating: <CrownRating rating={album.myRating} /></p>}
          {album.myNotes && (
            <section>
              <h2>Bri's notes</h2>
              <p>{album.myNotes}</p>
            </section>
          )}
          {album.itunesCollectionId && (
            <TrackList collectionId={album.itunesCollectionId} explicitness={album.explicitness} />
          )}

        </>
      )}
    </>
  )
}