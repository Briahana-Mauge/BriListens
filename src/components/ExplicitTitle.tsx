import styles from './ExplicitTitle.module.css'

// A song or album title, with an "E" beside the last word when it is explicit.
export default function ExplicitTitle({ title, isExplicit }: { title: string; isExplicit: boolean }) {
  const lastWord = title.lastIndexOf(' ') + 1
  return (
    <>
      {title.slice(0, lastWord)}
      <span className={styles.lastWord}>
        {title.slice(lastWord)}
        {isExplicit && (
          <span className={styles.badge} role="img" aria-label="Explicit" title="Explicit">
            E
          </span>
        )}
      </span>
    </>
  )
}
