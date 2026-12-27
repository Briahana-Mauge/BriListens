import { useAuth } from '../auth.ts'
import Catalogue from '../components/Catalogue.tsx'
import { db } from '../firebase.ts'
import styles from './Admin.module.css'

export default function Admin() {
  const { user, loading, isOwner } = useAuth()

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
    return db ? <Catalogue db={db} /> : <p>Firebase is not configured.</p>
  }

  return (
    <div className={styles.admin}>
      <h1>Admin</h1>
      {body()}
    </div>
  )
}
