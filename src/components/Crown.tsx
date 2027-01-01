import Tip from './Tip.tsx'
import styles from './Crown.module.css'

// One small crown, for a favorite song. Faded when it is off.
export default function Crown({ on = true }: { on?: boolean }) {
  return <span className={on ? `${styles.crown} ${styles.on}` : styles.crown} aria-hidden="true" />
}

// The crown with words for screen readers, for the public pages.
export function FavoriteCrown() {
  return (
    <Tip label="Bri's favorite">
      <Crown />
    </Tip>
  )
}
