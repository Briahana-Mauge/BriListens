import type { Firestore } from 'firebase/firestore'
import { useEffect, useState } from 'react'
import { favoritesViews, getFavoritesFirst, saveFavoritesFirst, type FavoritesView } from '../settings.ts'
import styles from './FavoritesSetting.module.css'
import Panel from './Panel.tsx'

// Picks what people see first on the Favorites page.
export default function FavoritesSetting({ db }: { db: Firestore }) {
  const [first, setFirst] = useState<FavoritesView | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    getFavoritesFirst(db).then(setFirst, () => setMessage('Could not load this setting.'))
  }, [db])

  async function change(next: FavoritesView) {
    const before = first
    setFirst(next)
    setMessage('')
    try {
      await saveFavoritesFirst(db, next)
      setMessage('Saved!')
    } catch {
      setFirst(before)
      setMessage('Could not save it. Try again.')
    }
  }

  return (
    <Panel title="Favorites page">
      <div className={styles.setting}>
        <label>
          Show first{' '}
          <select value={first ?? ''} disabled={!first} onChange={(event) => change(event.target.value as FavoritesView)}>
            {!first && <option value="">{message ? 'Not available' : 'Loading...'}</option>}
            {favoritesViews.map(({ id, label }) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span role="status">{message}</span>
      </div>
    </Panel>
  )
}
