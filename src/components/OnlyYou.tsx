import styles from './OnlyYou.module.css'

// Marks a CD that nobody else can see.
export default function OnlyYou() {
  return (
    <span className={styles.pill}>
      <svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true">
        <path d="M12 2a5 5 0 0 0-5 5v3H5v12h14V10h-2V7a5 5 0 0 0-5-5zm-3 8V7a3 3 0 0 1 6 0v3z" />
      </svg>
      Only you
    </span>
  )
}
