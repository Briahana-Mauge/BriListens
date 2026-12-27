import type { Firestore } from 'firebase/firestore'
import { useCallback, useEffect, useState } from 'react'
import { addAlbum, deleteAlbum, listAlbums, updateAlbum, type Album, type AlbumInput } from '../albums.ts'
import AlbumForm from './AlbumForm.tsx'

export default function Catalogue({ db }: { db: Firestore }) {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  const [editing, setEditing] = useState<Album | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  // Changing this gives the add form a fresh, empty state after a save.
  const [formVersion, setFormVersion] = useState(0)

  const load = useCallback(
    () =>
      listAlbums(db)
        .then(setAlbums)
        .catch(() => setError('Could not load your CDs. Reload the page to try again.')),
    [db],
  )

  useEffect(() => {
    load()
  }, [load])

  async function save(input: AlbumInput) {
    if (editing) await updateAlbum(db, editing.id, input)
    else await addAlbum(db, input)
    setMessage(`${editing ? 'Saved' : 'Added'} ${input.title}.`)
    setEditing(null)
    setFormVersion((version) => version + 1)
    await load()
  }

  async function remove(album: Album) {
    setError('')
    try {
      await deleteAlbum(db, album.id)
      setMessage(`Deleted ${album.title}.`)
      if (editing?.id === album.id) setEditing(null)
      await load()
    } catch {
      setError(`Could not delete ${album.title}.`)
    }
    setDeleting(null)
  }

  return (
    <>
      <p role="status">{message}</p>
      {error && <p role="alert">{error}</p>}
      <h2>{editing ? `Edit ${editing.title}` : 'Add a CD'}</h2>
      <AlbumForm
        key={editing?.id ?? `new-${formVersion}`}
        album={editing ?? undefined}
        onSave={save}
        onCancel={editing ? () => setEditing(null) : undefined}
      />
      <h2>Your CDs{albums && ` (${albums.length})`}</h2>
      {!albums && !error && <p>Loading...</p>}
      {albums?.length === 0 && <p>No CDs yet. Add your first one above.</p>}
      <ul>
        {albums?.map((album) => (
          <li key={album.id}>
            {album.title} by {album.artist} ({album.year}){' '}
            {deleting === album.id ? (
              // Keys stop React reusing the Delete button, so a double click cannot confirm.
              // "Keep it" comes first and takes focus, so pressing Enter twice is safe too.
              <span key="confirm">
                Delete this CD for good?{' '}
                <button type="button" autoFocus onClick={() => setDeleting(null)}>
                  Keep it
                </button>{' '}
                <button type="button" onClick={() => remove(album)}>
                  Yes, delete
                </button>
              </span>
            ) : (
              <span key="actions">
                <button
                  type="button"
                  aria-label={`Edit ${album.title}`}
                  onClick={() => {
                    setEditing(album)
                    setMessage('')
                    window.scrollTo(0, 0)
                  }}
                >
                  Edit
                </button>{' '}
                <button type="button" aria-label={`Delete ${album.title}`} onClick={() => setDeleting(album.id)}>
                  Delete
                </button>
              </span>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
