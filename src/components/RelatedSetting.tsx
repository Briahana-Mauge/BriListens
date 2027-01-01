import type { Firestore } from 'firebase/firestore'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { listAlbums } from '../albums.ts'
import { artistNames, compareNames, plainText } from '../artists.ts'
import { getArtistPairs, isSamePair, saveArtistPairs, type ArtistPair } from '../related.ts'
import NamesInput from './NamesInput.tsx'
import Panel from './Panel.tsx'
import styles from './RelatedSetting.module.css'

const blank: ArtistPair = { one: '', two: '', why: '' }

// Where I say which artists go together, for "Related artists" on the album pages.
export default function RelatedSetting({ db }: { db: Firestore }) {
  const [pairs, setPairs] = useState<ArtistPair[] | null>(null)
  const [artists, setArtists] = useState<string[]>([])
  const [draft, setDraft] = useState(blank)
  // The one being changed, or null when adding.
  const [editing, setEditing] = useState<ArtistPair | null>(null)
  // The list from before the last removal, so it can be undone.
  const [undo, setUndo] = useState<ArtistPair[] | null>(null)
  const [saving, setSaving] = useState(false)
  const [message, setMessage] = useState('')
  const form = useRef<HTMLFormElement>(null)

  useEffect(() => {
    getArtistPairs(db).then(setPairs, () => setMessage('Could not load the list. Reload to try again.'))
    listAlbums(db).then((albums) => setArtists([...new Set(albums.flatMap(artistNames))].sort(compareNames)), console.error)
  }, [db])

  const owned = new Set(artists.map(plainText))
  const missing = (pair: ArtistPair) => (artists.length ? [pair.one, pair.two].filter((name) => !owned.has(plainText(name))) : [])

  async function save(next: ArtistPair[], done: string) {
    setSaving(true)
    setMessage('')
    try {
      await saveArtistPairs(db, next)
      setPairs(next)
      setMessage(done)
      return true
    } catch (caught) {
      console.error(caught)
      setMessage('Could not save it. Try again.')
      return false
    } finally {
      setSaving(false)
    }
  }

  function stopEditing() {
    setEditing(null)
    setDraft(blank)
  }

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!pairs) return
    const pair = { one: draft.one.trim(), two: draft.two.trim(), why: draft.why.trim() }
    if (!pair.one || !pair.two || !pair.why) return setMessage('Fill in all three boxes.')
    if (plainText(pair.one) === plainText(pair.two)) return setMessage('Pick two different artists.')
    if (pairs.some((other) => other !== editing && isSamePair(other, pair))) return setMessage('Those two are already in the list.')
    const next = editing ? pairs.map((other) => (other === editing ? pair : other)) : [pair, ...pairs]
    if (await save(next, editing ? 'Changed!' : 'Added!')) {
      setUndo(null)
      stopEditing()
    }
  }

  async function remove(pair: ArtistPair) {
    if (!pairs) return
    if (await save(pairs.filter((other) => other !== pair), `Removed ${pair.one} and ${pair.two}.`)) {
      setUndo(pairs)
      if (editing === pair) stopEditing()
    }
  }

  return (
    <Panel title="Related artists">
      <p className={styles.hint}>
        Each artist shows on the other one's album pages. Artists who made a CD together are linked already, so you don't need
        to add them.
      </p>
      <form ref={form} className={styles.form} onSubmit={submit}>
        <label>
          Artist
          <NamesInput required value={draft.one} known={artists} onChange={(one) => setDraft({ ...draft, one })} />
        </label>
        <label>
          Goes with
          <NamesInput required value={draft.two} known={artists} onChange={(two) => setDraft({ ...draft, two })} />
        </label>
        <label className={styles.why}>
          Why (people see this)
          <input
            required
            maxLength={80}
            placeholder="They sang The Boy Is Mine together"
            value={draft.why}
            onChange={(event) => setDraft({ ...draft, why: event.target.value })}
          />
        </label>
        <div className={styles.buttons}>
          <button disabled={saving || !pairs}>{editing ? 'Save changes' : 'Add pair'}</button>
          {editing && (
            <button type="button" onClick={stopEditing}>
              Cancel
            </button>
          )}
          <span role="status">{message}</span>
          {undo && (
            <button
              type="button"
              disabled={saving}
              onClick={async () => {
                if (await save(undo, 'Put back.')) setUndo(null)
              }}
            >
              Undo
            </button>
          )}
        </div>
      </form>
      {pairs && (
        <ul className={styles.list}>
          {pairs.map((pair) => (
            <li key={`${pair.one}|${pair.two}`} className={pair === editing ? styles.editing : undefined}>
              <span>
                <b>
                  {pair.one} + {pair.two}
                </b>
                <small>{pair.why}</small>
                {missing(pair).length > 0 && <small className={styles.missing}>Not showing: no CDs by {missing(pair).join(' or ')}</small>}
              </span>
              <button
                type="button"
                aria-label={`Edit ${pair.one} and ${pair.two}`}
                onClick={() => {
                  setEditing(pair)
                  setDraft(pair)
                  setMessage('')
                  form.current?.querySelector('input')?.focus()
                }}
              >
                Edit
              </button>
              <button type="button" disabled={saving} aria-label={`Remove ${pair.one} and ${pair.two}`} onClick={() => remove(pair)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  )
}
