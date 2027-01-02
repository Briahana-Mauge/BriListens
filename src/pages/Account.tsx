import { useEffect } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../auth.ts'
import DeleteAccount from '../components/DeleteAccount.tsx'
import { usePageTitle } from '../usePageTitle.ts'
import { useUsername } from '../useUsername.ts'
import about from './About.module.css'
import styles from './Privacy.module.css'

// Not in the menu. Signed-in visitors get here from "Account" beside their name.
export default function Account() {
  usePageTitle('Your account')
  const { user } = useAuth()
  const username = useUsername()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <article className={`${about.story} ${styles.privacy}`}>
      {/* Keeps it out of Google's results. */}
      <meta name="robots" content="noindex" />
      <h1>Your account</h1>
      {user && username && (
        <p>
          Your username is <strong>{username}</strong>. It's the only name other people see.
        </p>
      )}
      {user && username === null && (
        <p>You haven't picked a username yet. You'll choose one the first time you comment or suggest an album.</p>
      )}
      <p>You can edit or delete your comments, delete your suggestions, change or remove your ratings, take albums off <Link to="/my-cds">your lists</Link>, and change or delete your Stats page layouts at any time.</p>

      <h2>Delete your account</h2>
      <p>This deletes everything above at once. Three things stay with me, and nobody else can see them:</p>
      <ul>
        <li>
          <strong>Old backups.</strong> I save copies of the site in case something breaks. Your username and posts may be
          in one until I replace it.
        </li>
        <li>
          <strong>Album names.</strong> I keep a list of every album people suggest, but not who suggested it.
        </li>
        <li>
          <strong>Messages.</strong> Anything you sent me from the <Link to="/contact">Contact</Link> or Stats page stays in my
          email. Ask me and I'll delete it.
        </li>
      </ul>
      <DeleteAccount />

      <p className={styles.updated}>
        <Link to="/privacy">How I keep your info safe</Link>
      </p>
    </article>
  )
}
