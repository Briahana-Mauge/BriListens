import badge from '../assets/listen-on-apple-music.svg'
import styles from './AppleCredit.module.css'

// Apple asks for its own badge near previews, and it can't be changed in any way. This is as small
// as Apple allows: 30 pixels tall. The words "provided courtesy of iTunes" are at the bottom of
// every page, in App.tsx. The terms: https://performance-partners.apple.com/search-api
export default function AppleCredit({ href }: { href?: string }) {
  // Saves the badge's spot, so nothing moves when it shows up.
  if (!href) return <span className={styles.badge} />
  return (
    <a className={styles.badge} href={href} target="_blank" rel="noreferrer">
      <img src={badge} alt="Listen on Apple Music" width={103} height={30} />
    </a>
  )
}
