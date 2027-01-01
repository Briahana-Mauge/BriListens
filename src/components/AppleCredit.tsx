import badge from '../assets/listen-on-apple-music.svg'
import styles from './AppleCredit.module.css'

// Apple asks for these words and its own badge wherever previews play, and the badge can't be
// changed in any way. The terms: https://performance-partners.apple.com/search-api
// The link is left out when there is nothing to open yet.
export default function AppleCredit({ href }: { href?: string }) {
  return (
    <div className={styles.credit}>
      <span>Previews provided courtesy of iTunes</span>
      {href && (
        <a href={href} target="_blank" rel="noreferrer">
          <img src={badge} alt="Listen on Apple Music" width={144} height={42} />
        </a>
      )}
    </div>
  )
}
