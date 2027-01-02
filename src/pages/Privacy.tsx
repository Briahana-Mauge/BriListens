import { useEffect } from 'react'
import { Link } from 'react-router'
import { asksHere, choose, useChoice } from '../analytics.ts'
import buttons from '../components/Button.module.css'
import { contactEmail } from '../contact.ts'
import about from './About.module.css'
import styles from './Privacy.module.css'
import { usePageTitle } from '../usePageTitle.ts'

// Keep this true. Update it, and the date, whenever the site starts saving something new.
export default function Privacy() {
  usePageTitle('Privacy')
  const counted = useChoice() === 'yes'
  // The link here is at the bottom of other pages, so start this one at the top.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [])

  return (
    <article className={`${about.story} ${styles.privacy}`}>
      <h1>Your privacy</h1>
      <p>I made BriListens to share my CDs, not to collect your info. Here's everything the site keeps.</p>

      <h2>If you're just looking around</h2>
      <p>You don't need an account. If you change how the albums are shown, only your device remembers it.</p>

      <h2>If you sign in</h2>
      <p>
        Google shares your name, email, and profile photo with the site's sign-in system. I'm the only person who can
        look them up there. They're never shown to other visitors, and I never see your password.
      </p>
      <p>If you customize the Stats page, your layouts are saved to your account. Other visitors can't see them.</p>

      <h2>If you send me a message</h2>
      <p>
        A service called Formspree sends it to my email and keeps a copy for me. Your email address is optional, and I only
        use it to answer you.
      </p>

      <h2>What everyone can see</h2>
      <ul>
        <li>Your username</li>
        <li>Your comments and album suggestions, once I approve them</li>
        <li>How many people favorited, own, or want each album.</li>
        <li>
          The average rating for each album. The site doesn't show who gave which rating, but ratings are stored
          publicly under a random ID that could be matched to your username.
        </li>
      </ul>

      <h2>Who helps run the site</h2>
      <ul>
        {/* Google's terms require naming Google Analytics and its cookies. */}
        <li>
          Google handles sign-in, the database, and visitor stats, such as which pages people open, which songs they
          play, and what they search for. The stats use{' '}
          <a href="https://policies.google.com/technologies/partner-sites">Google Analytics</a> and its cookies.
        </li>
        <li>Netlify hosts the site.</li>
        <li>Formspree delivers the messages people send me.</li>
        <li>Apple provides song previews and most album covers. A few covers come from Wikipedia and other sites.</li>
      </ul>
      <p>Like any website you visit, these companies can see basic details such as your IP address.</p>

      {/* Only for people who were asked, so they can change their answer. */}
      {asksHere && (
        <p>
          <span role="status">{counted ? 'You said I can count your visits.' : "Your visits aren't being counted."}</span>{' '}
          <button type="button" className={buttons.link} onClick={() => choose(counted ? 'no' : 'yes')}>
            {counted ? 'Stop counting me' : 'Count me'}
          </button>
        </p>
      )}

      <h2>If you change your mind</h2>
      <p>
        You can change or delete anything you post, or delete everything at once on{' '}
        <Link to="/account">your account page</Link>. After that, only three things stay with me: old backups of the site, until I
        replace them, a list of every album people suggest, without who suggested it, and any messages you sent me. Email me
        if you want those deleted too.
      </p>

      <h2>Questions?</h2>
      <p>
        Email me at <a href={`mailto:${contactEmail}`}>{contactEmail}</a>.
      </p>

      <p className={styles.updated}>Last updated: January 2, 2027</p>
    </article>
  )
}
