import styles from './MotionNote.module.css'

// Hidden with CSS unless the visitor's device is set to reduce motion.
export default function MotionNote() {
  return (
    <div className={styles.note}>
      <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true">
        <path d="M12 3 2 21h20z" fill="#141a26" stroke="#141a26" strokeWidth="2" strokeLinejoin="round" />
        <path d="M12 9v6M12 18v.5" stroke="#eff885" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <p>
        <strong>Animations are off</strong> because your device is set to reduce motion. To see animations, turn off
        Reduce Motion in your device's accessibility settings.
      </p>
    </div>
  )
}
