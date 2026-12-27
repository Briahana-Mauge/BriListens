import blackCrown from '../assets/crown_black.png'
import yellowCrown from '../assets/crown_yellow.png'
import styles from './CrownRating.module.css'

// Works for any number from 0 to 5, so it can show halves and averages.
export default function CrownRating({ rating }: { rating: number }) {
  return (
    <span className={styles.crowns} role="img" aria-label={`${rating} out of 5 crowns`}>
      {[1, 2, 3, 4, 5].map((number) => {
        // How much of this crown to show, from 0 (none) to 1 (all).
        const filled = Math.min(Math.max(rating - (number - 1), 0), 1)
        return (
          <span key={number} className={styles.spot}>
            <img src={blackCrown} alt="" className={styles.faded} />
            <span className={styles.solid} style={{ clipPath: `inset(-2px ${(1 - filled) * 100}% -2px 0)` }}>
              <img src={yellowCrown} alt="" />
            </span>
          </span>
        )
      })}
    </span>
  )
}
