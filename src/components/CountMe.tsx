import { Link } from 'react-router'
import { choose, useChoice } from '../analytics.ts'
import { useAuth } from '../auth.ts'
import buttons from './Button.module.css'
import styles from './CountMe.module.css'

// Only people in the UK and Europe see this.
export default function CountMe() {
  const { loading, isOwner } = useAuth()
  const choice = useChoice()
  if (loading || isOwner || choice !== 'ask') return null
  return (
    <section className={styles.ask} aria-label="Cookies">
      <p>
        <strong>Is it okay if I count your visit?</strong> Google Analytics uses cookies to show me how many people stop by.{' '}
        <Link to="/privacy">More about that</Link>
      </p>
      {/* The same size and color, so neither answer is pushed. */}
      <div>
        <button type="button" className={buttons.silver} onClick={() => choose('yes')}>
          Yes, count me
        </button>
        <button type="button" className={buttons.silver} onClick={() => choose('no')}>
          No thanks
        </button>
      </div>
    </section>
  )
}
