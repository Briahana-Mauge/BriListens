import { useCallback, useEffect, useMemo, useState } from 'react'
import { listAlbums, type Album } from '../albums.ts'
import { artistNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import LabelKey from '../components/LabelKey.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import SuggestForm from '../components/SuggestForm.tsx'
import SuggestionCard from '../components/SuggestionCard.tsx'
import { db } from '../firebase.ts'
import {
  albumKey,
  deleteSuggestion,
  getSuggestions,
  groupByAlbum,
  isWaiting,
  labelGroups,
  sortByLabel,
  type PickedAlbum,
  type Suggestion,
} from '../suggestions.ts'
import { waitingChanged } from '../useWaitingCount.ts'
import styles from './Suggest.module.css'

export default function Suggest() {
  const { user, loading } = useAuth()
  const uid = user?.uid
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [collection, setCollection] = useState<Album[]>([])
  const [error, setError] = useState('')
  const [picked, setPicked] = useState('All')

  const load = useCallback(async () => {
    if (!db) return
    await getSuggestions(db, uid).then(
      (found) => {
        setSuggestions(found)
        setError('')
      },
      (caught) => {
        console.error(caught)
        setError('Could not load the suggestions. Reload to try again.')
      },
    )
  }, [uid])

  useEffect(() => {
    // Waits for sign-in, so people's own waiting ones come in the first time.
    if (!loading) load()
  }, [load, loading])

  useEffect(() => {
    // Without this the page still works. It only cannot tell which ones I already have.
    if (db) listAlbums(db).then(setCollection, console.error)
  }, [])

  // Finds an album in my collection by its Apple ID, or by its title and any of its artist names.
  const owned = useMemo(() => {
    const ids = new Map<string | number, string>()
    for (const album of collection) {
      if (album.itunesCollectionId) ids.set(album.itunesCollectionId, album.id)
      for (const artist of [album.artist, ...artistNames(album)]) ids.set(albumKey({ title: album.title, artist }), album.id)
    }
    return ids
  }, [collection])
  const ownedId = (album: PickedAlbum) => owned.get(album.itunesCollectionId ?? '') ?? owned.get(albumKey(album))

  async function remove(id: string) {
    if (!db) return
    try {
      await deleteSuggestion(db, id)
      waitingChanged()
      await load()
    } catch {
      setError('Could not delete it. Try again.')
    }
  }

  const albums = sortByLabel(groupByAlbum(suggestions ?? []))
  const approved = albums.filter((album) => !isWaiting(album))
  const shown = approved.length

  // Only labels with something in them.
  const labels = labelGroups
    .map(({ name, statuses }) => ({ name, albums: approved.filter((album) => statuses.includes(album.status)) }))
    .filter((label) => label.albums.length > 0)
  // Goes back to all of them if the last album with the picked label is gone.
  const current = labels.find(({ name }) => name === picked)

  return (
    <div className={styles.page}>
      <h1>What should Bri listen to next?</h1>
      <p className={styles.intro}>Know an album that belongs in this collection? Find it, say why you love it, and send it over!</p>
      <section className={styles.panel} aria-label="Suggest an album">
        <SuggestForm suggestions={suggestions ?? []} ownedId={ownedId} onSent={load} />
      </section>
      {error && <p role="alert">{error}</p>}
      {!suggestions && !error && <LoadingCD message="Loading suggestions..." />}
      {suggestions && albums.length === 0 && <p className={styles.count}>No suggestions yet. Be the first!</p>}
      {shown > 0 && (
        <p className={styles.count}>
          <strong>
            {shown} {shown === 1 ? 'album' : 'albums'}
          </strong>{' '}
          suggested so far
        </p>
      )}
      {shown > 0 && (
        <div className={styles.labels} role="group" aria-label="Show">
          {[{ name: 'All', albums: approved }, ...labels].map(({ name, albums: inLabel }) => (
            <button
              key={name}
              type="button"
              className={buttons.silver}
              aria-pressed={name === (current?.name ?? 'All')}
              onClick={() => setPicked(name)}
            >
              {name} ({inLabel.length})
            </button>
          ))}
        </div>
      )}
      {shown > 0 && (
        <div className={styles.key}>
          <LabelKey />
        </div>
      )}
      <ul className={styles.grid}>
        {(current?.albums ?? albums).map((album) => (
          <SuggestionCard
            key={album.key}
            album={album}
            ownedId={ownedId(album)}
            mine={album.from.find((item) => item.uid === uid)}
            onRemove={remove}
          />
        ))}
      </ul>
    </div>
  )
}
