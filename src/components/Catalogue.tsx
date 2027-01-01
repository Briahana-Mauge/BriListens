import type { Firestore } from 'firebase/firestore'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router'
import { addAlbum, deleteAlbum, genreNames, labelNames, listAlbums, updateAlbum, type Album, type AlbumInput } from '../albums.ts'
import { compareNames, hasWords } from '../artists.ts'
import InsertsReminder from './InsertsReminder.tsx'
import AlbumForm from './AlbumForm.tsx'
import styles from './Catalogue.module.css'

export default function Catalogue({ db }: { db: Firestore }) {
  const [albums, setAlbums] = useState<Album[] | null>(null)
  // The address says what is open, so album pages can link here: /admin?edit=ALBUM_ID,
  // /admin?edit=new for a blank form, or just /admin for the list.
  const [params, setParams] = useSearchParams()
  const editId = params.get('edit')
  const open = editId === 'new' ? 'new' : (albums?.find((album) => album.id === editId) ?? null)
  const isOpening = editId !== null && open === null && albums === null
  const isMissing = editId !== null && open === null && albums !== null
  const [deleting, setDeleting] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [onlyNeedsInserts, setOnlyNeedsInserts] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)

  const load = useCallback(
    () =>
      listAlbums(db)
        .then(setAlbums)
        .catch(() => setError('Could not load your CDs. Reload the page to try again.')),
    [db],
  )

  useEffect(() => {
    load()
    // An album page may have been scrolled down when I clicked its Edit button.
    window.scrollTo(0, 0)
  }, [load])

  // Swaps between the list and the form, starting at the top each time.
  function show(id: string | null) {
    // Closing replaces the form in the browser's history, so Back does not reopen it.
    setParams(id ? { edit: id } : {}, { replace: id === null })
    setDeleting(null)
    setMessage('')
    setError('')
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }

  async function save(input: AlbumInput) {
    const isEdit = open !== null && open !== 'new'
    if (isEdit) await updateAlbum(db, open.id, input)
    else await addAlbum(db, input)
    show(null)
    setMessage(`${isEdit ? 'Saved' : 'Added'} ${input.title}.`)
    await load()
  }

  async function remove(album: Album) {
    setError('')
    setMessage('')
    try {
      await deleteAlbum(db, album.id)
      setMessage(`Deleted ${album.title}.`)
      await load()
    } catch {
      setError(`Could not delete ${album.title}.`)
    }
    setDeleting(null)
  }

  const needInserts = albums?.filter((album) => album.needsInserts).length ?? 0
  const found = albums?.filter(
    (album) =>
      hasWords(`${album.title} ${album.artist}`, search) &&
      // Shows everything again once the last one is fixed.
      (!onlyNeedsInserts || needInserts === 0 || album.needsInserts),
  )

  return (
    <>
      <p role="status" className={styles.message}>
        {message}
      </p>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}

      <div className={styles.top}>
        <h2 ref={heading} tabIndex={-1}>
          {isOpening ? 'Opening your CD...' : open === null ? `Your CDs${albums ? ` (${albums.length})` : ''}` : open === 'new' ? 'Add a CD' : `Edit ${open.title}`}
        </h2>
        {open === null ? (
          <button type="button" className={styles.add} onClick={() => show('new')}>
            Add a CD
          </button>
        ) : (
          <button type="button" onClick={() => show(null)}>
            Back to your CDs
          </button>
        )}
      </div>

      {isMissing && <p>That CD isn't in your collection. It may have been deleted.</p>}

      {isOpening ? null : open !== null ? (
        <AlbumForm
          key={open === 'new' ? 'new' : open.id}
          album={open === 'new' ? undefined : open}
          knownLabels={[...new Set(albums?.flatMap(labelNames))].sort(compareNames)}
          knownGenres={[...new Set(albums?.flatMap(genreNames))].sort(compareNames)}
          onSave={save}
          onCancel={() => show(null)}
        />
      ) : (
        <>
          {!albums && !error && <p>Loading...</p>}
          {albums?.length === 0 && <p>No CDs yet. Add your first one with the blue button.</p>}
          {albums && albums.length > 0 && (
            <label className={styles.search}>
              Find a CD by title or artist
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} />
            </label>
          )}
          {needInserts > 0 && (
            <label className={styles.only}>
              <input type="checkbox" checked={onlyNeedsInserts} onChange={(event) => setOnlyNeedsInserts(event.target.checked)} />
              Show only CDs that need artwork and liner notes ({needInserts})
            </label>
          )}
          {albums && albums.length > 0 && found?.length === 0 && <p>No CDs match that search.</p>}
          <ul className={styles.list}>
            {found?.map((album) => (
              <li key={album.id}>
                {album.artworkUrl ? (
                  <img
                    className={styles.cover}
                    src={album.artworkUrl.replace('100x100bb', '200x200bb')}
                    alt=""
                    width={64}
                    height={64}
                    loading="lazy"
                  />
                ) : (
                  <span className={styles.cover} />
                )}
                <span className={styles.name}>
                  {album.title}
                  <small>
                    {album.artist}, {album.year}
                  </small>
                  {album.needsInserts && <InsertsReminder />}
                </span>
                {deleting === album.id ? (
                  // Keys stop React reusing the Delete button, so a double click cannot confirm.
                  // "Keep it" comes first and takes focus, so pressing Enter twice is safe too.
                  <span key="confirm" className={styles.actions} role="group" aria-label={`Delete ${album.title} for good?`}>
                    <button type="button" autoFocus onClick={() => setDeleting(null)}>
                      Keep it
                    </button>
                    <button type="button" className={styles.confirm} onClick={() => remove(album)}>
                      Delete for good
                    </button>
                  </span>
                ) : (
                  <span key="actions" className={styles.actions}>
                    <button type="button" aria-label={`Edit ${album.title}`} onClick={() => show(album.id)}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className={styles.delete}
                      aria-label={`Delete ${album.title}`}
                      onClick={() => setDeleting(album.id)}
                    >
                      Delete
                    </button>
                  </span>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  )
}
