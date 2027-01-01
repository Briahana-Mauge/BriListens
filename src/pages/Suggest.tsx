import { useCallback, useEffect, useMemo, useState } from 'react'
import { listAlbums, type Album } from '../albums.ts'
import { artistNames } from '../artists.ts'
import { useAuth } from '../auth.ts'
import LabelKey from '../components/LabelKey.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import bar from '../components/SilverBar.module.css'
import SuggestForm from '../components/SuggestForm.tsx'
import SuggestionCard from '../components/SuggestionCard.tsx'
import SuggestionCarousel from '../components/SuggestionCarousel.tsx'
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
import { usePageTitle } from '../usePageTitle.ts'

export default function Suggest() {
  usePageTitle('Suggest an album')
  const { user, loading } = useAuth()
  const uid = user?.uid
  const [suggestions, setSuggestions] = useState<Suggestion[] | null>(null)
  const [collection, setCollection] = useState<Album[]>([])
  const [error, setError] = useState('')
  const [picked, setPicked] = useState('All')
  const [view, setView] = useState<'grid' | 'carousel'>('grid')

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
  const inView = current?.albums ?? albums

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
        <div className={`${bar.bar} ${styles.labels}`} role="group" aria-label="Show">
          {[{ name: 'All', albums: approved }, ...labels].map(({ name, albums: inLabel }) => (
            <button
              key={name}
              type="button"
              aria-pressed={name === (current?.name ?? 'All')}
              onClick={() => setPicked(name)}
            >
              {name} <span className={bar.badge}>{inLabel.length}</span>
            </button>
          ))}
        </div>
      )}
      {shown > 0 && (
        <div className={styles.key}>
          <LabelKey />
        </div>
      )}
      {inView.length > 0 && (
        <div className={`${bar.bar} ${bar.small} ${styles.views}`} role="group" aria-label="View">
          <button type="button" aria-pressed={view === 'grid'} onClick={() => setView('grid')}>
            <svg viewBox="0 0 16 16" width="15" height="15" fill="currentColor" aria-hidden="true">
              <path d="M2 1h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zm8 0h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V2a1 1 0 0 1 1-1zM2 9h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1zm8 0h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1z" />
            </svg>
            Grid
          </button>
          <button type="button" aria-pressed={view === 'carousel'} onClick={() => setView('carousel')}>
            <svg viewBox="0 0 20 16" width="19" height="15" fill="currentColor" aria-hidden="true">
              <rect x="5.5" y="1" width="9" height="14" rx="1.5" />
              <path d="M1 4h2.6v8H1a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1zm15.4 0H19a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2.6z" opacity="0.65" />
            </svg>
            Carousel
          </button>
        </div>
      )}
      {view === 'carousel' ? (
        // Starts from the first one again when the label changes.
        <SuggestionCarousel key={current?.name} albums={inView} ownedId={ownedId} uid={uid} onRemove={remove} />
      ) : (
        <ul className={styles.grid}>
          {inView.map((album) => (
            <SuggestionCard
              key={album.key}
              album={album}
              ownedId={ownedId(album)}
              mine={album.from.find((item) => item.uid === uid)}
              onRemove={remove}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
