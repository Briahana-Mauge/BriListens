import { useEffect, useState, type MouseEvent } from 'react'
import styles from './BackToTop.module.css'
import tips from './Tip.module.css'

export default function BackToTop() {
  const [show, setShow] = useState(false)

  useEffect(() => {
    const check = () => setShow(window.scrollY > 500)
    check()
    window.addEventListener('scroll', check, { passive: true })
    return () => window.removeEventListener('scroll', check)
  }, [])

  function goUp(event: MouseEvent) {
    const lessMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    window.scrollTo({ top: 0, behavior: lessMotion ? 'instant' : 'smooth' })
    // This button is about to disappear, so keyboard users carry on from the logo.
    // `detail` is 0 when the button was pressed with a key instead of clicked.
    if (event.detail === 0) document.querySelector<HTMLElement>('header a')?.focus({ preventScroll: true })
  }

  if (!show) return null
  return (
    <button type="button" className={`${styles.up} ${tips.tip}`} aria-label="Back to top" data-tip="Back to top" onClick={goUp}>
      <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M12 20V4M5 11l7-7 7 7" />
      </svg>
    </button>
  )
}
