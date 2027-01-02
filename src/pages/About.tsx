import { Link } from 'react-router'
import styles from './About.module.css'
import { usePageTitle } from '../usePageTitle.ts'

export default function About() {
  usePageTitle('About')
  return (
    <article className={styles.story}>
      <h1>Welcome to my CD collection</h1>
      <p>
        I come from a family of musicians, artists, DJs, producers, and people who just love to listen. Growing up,
        there was always music playing somewhere, and to this day there's a radio in my house that stays on 24/7. What
        better way to fill a room than with some great music?
      </p>
      <p>
        Music is still a huge part of my life. I love seeing it live, and so many of my memories have their own
        soundtrack.
      </p>
      <p>I'm also a <em>millennial</em>, so collecting CDs was my pastime growing up, and it still is.</p>
      <p className={styles.cheer}>Physical media FTW!</p>
      <p>
        The idea for this site came from a conversation with my brother about replacing the CDs I had when I was
        younger. Along the way, I accidentally bought an album I already owned. Twice! My CDs live in a binder, but I'm
        usually online when I'm looking for more. So why not keep a list of what I own online too? Now I can check
        before I buy the same album a third time.
      </p>
      <p>
        This site is where I catalogue the physical CDs I own: my favorite albums, my collector's pieces, and the
        staples in my household.
      </p>
      <p className={styles.name}>
        Why BriListens? I'm Bri, and these are the albums I listen to. Get it? 🤣
      </p>
      <p>
        Got an opinion? I'd love to hear it! Sign in with Google to rate the albums, leave a comment, or{' '}
        <Link to="/suggest">suggest what CD I should add next</Link>. You'll pick a username, so your real name
        stays private. <Link to="/privacy">Here's how I keep your info safe.</Link>
      </p>
      <p>Now go have a listen. Your next favorite album might be in here!</p>
      <Link to="/" className={styles.button}>
        See the collection
      </Link>
    </article>
  )
}
