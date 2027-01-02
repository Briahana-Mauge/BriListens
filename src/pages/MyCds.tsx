import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { listAlbums, type Album } from '../albums.ts'
import { useAuth } from '../auth.ts'
import buttons from '../components/Button.module.css'
import FlatCover from '../components/FlatCover.tsx'
import LoadingCD from '../components/LoadingCD.tsx'
import bar from '../components/SilverBar.module.css'
import SignInButton from '../components/SignInButton.tsx'
import { db } from '../firebase.ts'
import { getPicks, pickAlbum, type PickKind, type Picks } from '../picks.ts'
import { usePageTitle } from '../usePageTitle.ts'
import styles from './MyCds.module.css'

const lists: { kind: PickKind; label: string; empty: string }[] = [
  { kind: 'favorite', label: 'Favorites', empty: 'No favorites yet. Go flip through the collection!' },
  { kind: 'own', label: 'I own it', empty: "Nothing here yet. Do we have any of the same CDs? Go see!" },
  { kind: 'want', label: 'I want it', empty: 'Nothing here yet. Go find your next CD!' },
]

// What a signed-in visitor picked on the album pages. Nobody else can open theirs.
export default function MyCds() {
  usePageTitle('My CDs')
  const { user, loading } = useAuth()
  const uid = user?.uid
  const [albums, setAlbums] = useState<Map<string, Album> | null>(null)
  const [picks, setPicks] = useState<Picks | null>(null)
  const [kind, setKind] = useState<PickKind>('favorite')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [message, setMessage] = useState('')

  useEffect(() => {
    if (!db || !uid) return
    Promise.all([listAlbums(db), getPicks(db, uid)]).then(
      ([all, mine]) => {
        setAlbums(new Map(all.map((album) => [album.id, album])))
        setPicks(mine)
      },
      (caught) => {
        console.error(caught)
        setError('Your CDs did not load. Reload to try again.')
      },
    )
  }, [uid])

  async function change(album: Album, to: PickKind, done: string) {
    if (!db || !uid) return
    setSaving(true)
    setError('')
    setMessage('')
    try {
      setPicks((await pickAlbum(db, uid, album.id, to)).picks)
      setMessage(done)
    } catch (caught) {
      console.error(caught)
      setError('That did not save. Try again.')
    }
    setSaving(false)
  }

  // Leaves out any CD that is no longer in the collection.
  const albumsIn = (one: PickKind) => picks?.[one].flatMap((id) => albums?.get(id) ?? []) ?? []
  const shown = albumsIn(kind)

  return (
    <div className={styles.page}>
      {/* Keeps it out of Google's results. */}
      <meta name="robots" content="noindex" />
      <h1>My CDs</h1>
      {!loading && !user && (
        <>
          <p>Sign in to keep lists of your favorites, the CDs you own, and the ones you want.</p>
          <SignInButton />
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {(loading || user) && !picks && !error && <LoadingCD message="Finding your CDs..." />}
      {user && picks && albums && (
        <>
          <p className={styles.intro}>Only you can see this page.</p>
          <div className={bar.bar} role="group" aria-label="Show">
            {lists.map(({ kind: one, label }) => (
              <button
                key={one}
                type="button"
                aria-pressed={kind === one}
                onClick={() => {
                  setKind(one)
                  setMessage('')
                }}
              >
                {label}
                <span className={bar.badge}>{albumsIn(one).length}</span>
              </button>
            ))}
          </div>
          <p role="status" className={styles.message}>
            {message}
          </p>
          {shown.length === 0 ? (
            <div className={styles.empty}>
              <p>{lists.find((list) => list.kind === kind)?.empty}</p>
              <Link to="/" className={`${buttons.silver} ${buttons.blue}`}>
                See the collection
              </Link>
            </div>
          ) : (
            <ul className={styles.covers}>
              {shown.map((album) => (
                <li key={album.id}>
                  <Link to={`/album/${album.id}`}>
                    <FlatCover album={album} />
                    <strong>{album.title}</strong>
                    <span>
                      {album.artist}, {album.year}
                    </span>
                  </Link>
                  <div className={styles.actions}>
                    {kind === 'want' && (
                      <button
                        type="button"
                        className={buttons.link}
                        disabled={saving}
                        aria-label={`I got it! ${album.title}`}
                        onClick={() => change(album, 'own', `Nice! ${album.title} moved to "I own it".`)}
                      >
                        I got it!
                      </button>
                    )}
                    <button
                      type="button"
                      className={buttons.link}
                      disabled={saving}
                      aria-label={`Remove ${album.title}`}
                      onClick={() => change(album, kind, `Removed ${album.title}.`)}
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  )
}
