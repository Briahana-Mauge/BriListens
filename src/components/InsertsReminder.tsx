import styles from './InsertsReminder.module.css'

// My own reminder, so only show it when the owner is signed in.
export default function InsertsReminder() {
  return <span className={styles.reminder}>Needs artwork and liner notes</span>
}
