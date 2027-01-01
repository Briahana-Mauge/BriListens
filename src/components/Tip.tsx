import type { ReactNode } from 'react'
import styles from './Tip.module.css'

// An icon with words: a label that pops up when you point at it, and the same words for
// screen readers. Phones cannot point, so the key on the page explains the icons there.
export default function Tip({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <span className={`${styles.tip} ${className}`} role="img" aria-label={label} data-tip={label}>
      {children}
    </span>
  )
}
