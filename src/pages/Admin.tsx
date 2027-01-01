import { useSearchParams } from 'react-router'
import { useAuth } from '../auth.ts'
import AdminSuggestions from '../components/AdminSuggestions.tsx'
import Catalogue from '../components/Catalogue.tsx'
import FavoritesSetting from '../components/FavoritesSetting.tsx'
import WaitingComments from '../components/WaitingComments.tsx'
import { db } from '../firebase.ts'
import styles from './Admin.module.css'

export default function Admin() {
  const { user, loading, isOwner } = useAuth()
  const [params] = useSearchParams()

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
          <>
            <WaitingComments db={db} />
            <AdminSuggestions db={db} />
            <FavoritesSetting db={db} />
          </>
        )}
        <Catalogue db={db} />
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
