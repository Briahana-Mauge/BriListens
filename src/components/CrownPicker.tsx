import { useId, useState } from 'react'
import rating from './CrownRating.module.css'
import styles from './CrownPicker.module.css'

interface Props {
  // Null when they have not rated it yet.
  value: number | null
  disabled?: boolean
  onChange: (value: number) => void
}

// Five crowns to click. The left side of a crown is a half, and the right side is the whole
// one. Underneath they are radio buttons, so arrow keys and screen readers work too.
export default function CrownPicker({ value, disabled, onChange }: Props) {
  const name = useId()
  const [pointedAt, setPointedAt] = useState<number | null>(null)
  const shown = pointedAt ?? value ?? 0

  return (
    <fieldset className={styles.picker} disabled={disabled} onMouseLeave={() => setPointedAt(null)}>
      <legend className={styles.hidden}>Your rating, out of 5 crowns</legend>
      {[1, 2, 3, 4, 5].map((crown) => {
        // How much of this crown to fill, from 0 (none) to 1 (all).
        const filled = Math.min(Math.max(shown - (crown - 1), 0), 1)
        return (
          <span key={crown} className={`${rating.spot} ${styles.spot}`}>
            <span className={rating.faded} />
            <span className={rating.solid} style={{ clipPath: `inset(-2px ${(1 - filled) * 100}% -2px 0)` }} />
            {[crown - 0.5, crown].map((stars) => (
              <label key={stars} className={styles.half} onMouseEnter={() => setPointedAt(stars)}>
                <input
                  type="radio"
                  name={name}
                  className={styles.hidden}
                  checked={value === stars}
                  aria-label={`${stars} ${stars === 1 ? 'crown' : 'crowns'}`}
                  onChange={() => onChange(stars)}
                />
              </label>
            ))}
          </span>
        )
      })}
    </fieldset>
  )
}
