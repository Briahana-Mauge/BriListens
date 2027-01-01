import type { ReactNode } from 'react'
import Tip from './Tip.tsx'
import styles from './ExplicitTitle.module.css'

interface Props {
  title: string
  isExplicit: boolean
  // More icons to keep beside the last word.
  children?: ReactNode
}

// A song or album title, with an "E" beside the last word when it is explicit.
export default function ExplicitTitle({ title, isExplicit, children }: Props) {
  const lastWord = title.lastIndexOf(' ') + 1
  return (
    <>
      {title.slice(0, lastWord)}
      <span className={styles.lastWord}>
        {title.slice(lastWord)}
        {isExplicit && (
          <Tip label="Explicit" className={styles.badge}>
            E
          </Tip>
        )}
        {children}
      </span>
    </>
  )
}
