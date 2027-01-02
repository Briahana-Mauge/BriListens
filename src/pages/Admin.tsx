import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { countAlbums, refreshAverages } from '../albums.ts'
import { useAuth } from '../auth.ts'
import AdminSuggestions from '../components/AdminSuggestions.tsx'
import BackupSetting from '../components/BackupSetting.tsx'
import Catalogue from '../components/Catalogue.tsx'
import FavoritesSetting from '../components/FavoritesSetting.tsx'
import RelatedSetting from '../components/RelatedSetting.tsx'
import VisitorNumbers from '../components/VisitorNumbers.tsx'
import WaitingComments from '../components/WaitingComments.tsx'
import bar from '../components/SilverBar.module.css'
import { db } from '../firebase.ts'
import { getVisitorRatings } from '../ratings.ts'
import { useWaitingCounts } from '../useWaitingCount.ts'
import styles from './Admin.module.css'
import { usePageTitle } from '../usePageTitle.ts'

const tabs = [
  { id: 'cds', label: 'CDs' },
  { id: 'comments', label: 'Comments' },
  { id: 'suggestions', label: 'Suggestions' },
  { id: 'visitors', label: 'Visitors' },
  { id: 'settings', label: 'Settings' },
]

export default function Admin() {
  usePageTitle('Admin')
  const { user, loading, isOwner } = useAuth()
  // The address says which one is open, so a refresh stays on it: /admin?tab=comments
  const [params, setParams] = useSearchParams()
  const tab = params.has('edit') ? 'cds' : (tabs.find(({ id }) => id === params.get('tab'))?.id ?? 'cds')
  const [cds, setCds] = useState(0)
  const waiting: Record<string, number> = { ...useWaitingCounts(isOwner) }

  useEffect(() => {
    // Only the number on a tab, so a failure just leaves it off.
    if (!db || !isOwner) return
    const store = db
    countAlbums(store).then(setCds, console.error)
    // For Stats, which works without the latest ones.
    refreshAverages(store, async (id) => (await getVisitorRatings(store, id)).average).catch(console.error)
  }, [isOwner])

  function body() {
    if (loading) return <p role="status">Checking your sign-in...</p>
    if (!user) return <p>Sign in to continue.</p>
    if (!isOwner) {
      return (
        <>
          <p>Only the owner can use this page.</p>
          <p>
            Your user ID: <code>{user.uid}</code>
          </p>
        </>
      )
    }
    if (!db) return <p>Firebase is not configured.</p>
    return (
      <>
        {/* Out of the way while I add or edit a CD. */}
        {!params.has('edit') && (
          <div className={`${bar.bar} ${styles.tabs}`} role="group" aria-label="Admin pages">
            {tabs.map(({ id, label }) => (
              <button key={id} type="button" aria-pressed={tab === id} onClick={() => setParams(id === 'cds' ? {} : { tab: id })}>
                {label}
                {id === 'cds' && cds > 0 && <span className={bar.badge}>{cds}</span>}
                {waiting[id] ? (
                  <span className={`${bar.badge} ${styles.waiting}`}>
                    {waiting[id]}
                    <span className={styles.hidden}> waiting</span>
                  </span>
                ) : null}
              </button>
            ))}
          </div>
        )}
        {tab === 'cds' && <Catalogue db={db} onCount={setCds} />}
        {tab === 'comments' && <WaitingComments db={db} />}
        {tab !== 'cds' && <h2 className={styles.hidden}>{tabs.find(({ id }) => id === tab)?.label}</h2>}
        {tab === 'suggestions' && <AdminSuggestions db={db} />}
        {tab === 'visitors' && <VisitorNumbers db={db} />}
        {tab === 'settings' && (
          <>
            <FavoritesSetting db={db} />
            <RelatedSetting db={db} />
            <BackupSetting db={db} />
          </>
        )}
      </>
    )
  }

  return (
    <div className={styles.admin}>
      <h1>Admin</h1>
      {body()}
    </div>
  )
}
