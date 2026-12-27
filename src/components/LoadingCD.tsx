import styles from './LoadingCD.module.css'

export default function LoadingCD({ message }: { message: string }) {
  return (
    <div className={styles.loading} role="status">
      <div className={styles.disc} />
      <p>{message}</p>
    </div>
  )
}