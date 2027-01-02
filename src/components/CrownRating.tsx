import styles from './CrownRating.module.css'
import tips from './Tip.module.css'

// Works for any number from 0 to 5, so it can show halves and averages.
export default function CrownRating({ rating }: { rating: number }) {
  const words = `${rating} out of 5 crowns`
  return (
    // The label is on the outside, because some pages shrink the crowns.
    <span className={`${styles.labelled} ${tips.tip}`} data-tip={words}>
      <span className={styles.crowns} role="img" aria-label={words}>
        {[1, 2, 3, 4, 5].map((number) => {
          // How much of this crown to show, from 0 (none) to 1 (all).
          const filled = Math.min(Math.max(rating - (number - 1), 0), 1)
          return (
            <span key={number} className={styles.spot}>
              <span className={styles.faded} />
              <span className={styles.solid} style={{ clipPath: `inset(-2px ${(1 - filled) * 100}% -2px 0)` }} />
            </span>
          )
        })}
      </span>
    </span>
  )
}
