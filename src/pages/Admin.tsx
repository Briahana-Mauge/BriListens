import { useAuth } from '../auth.ts'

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
    return <p>You are signed in as the owner. Catalogue tools are coming soon.</p>
  }

  return (
    <>
      <h1>Admin</h1>
      {body()}
    </>
  )
}
