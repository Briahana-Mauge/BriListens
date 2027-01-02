import styles from './InsertsReminder.module.css'

// My own reminder to replace the disc, so only show it when the owner is signed in.
export default function ScratchedReminder() {
  return <span className={styles.reminder}>CD doesn't play</span>
}
