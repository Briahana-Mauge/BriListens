import { useEffect } from 'react'
import { contactEmail } from '../contact.ts'
import about from './About.module.css'
import styles from './Privacy.module.css'
import { usePageTitle } from '../usePageTitle.ts'

// Keep this true. Update it, and the date, whenever the site starts saving something new.
export default function Privacy() {
  usePageTitle('Privacy')
  // The link here is at the bottom of other pages, so start this one at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <article className={`${about.story} ${styles.privacy}`}>
      <h1>Your privacy</h1>
      <p>I made BriListens to share my CDs, not to collect your info. Here's everything the site keeps.</p>

      <h2>If you're just looking around</h2>
      <p>You don't need an account. I don't use ads or tracking.</p>

      <h2>If you sign in</h2>
      <p>
        Google shares your name, email, and profile photo with the site's sign-in system. I'm the only person who can
        look them up there. They're never shown to other visitors, and I never see your password.
      </p>

      <h2>What everyone can see</h2>
      <ul>
        <li>Your username</li>
        <li>Your comments and album suggestions, once I approve them</li>
        <li>
          The average rating for each album. The site doesn't show who gave which rating, but ratings are stored
          publicly under a random ID that could be matched to your username.
        </li>
      </ul>

      <h2>Who helps run the site</h2>
      <ul>
        <li>Google handles sign-in, the database, and the lettering.</li>
        <li>Netlify hosts the site.</li>
        <li>Apple provides album covers and song previews.</li>
      </ul>
      <p>Like any website you visit, these companies can see basic details such as your IP address.</p>

      <h2>Changing your mind</h2>
      <p>
        You can edit or delete your comments, delete your suggestions, and change or remove your ratings at any time. To have everything
        deleted, email me from the Google account you sign in with, so I know it's you.
      </p>

      <h2>Questions?</h2>
      <p>
        Email me at <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>

      <p className={styles.updated}>Last updated: December 31, 2026</p>
    </article>
  )
}
