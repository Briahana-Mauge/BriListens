import buttons from './Button.module.css'
import styles from './Pager.module.css'

interface Props {
  // Counts from 0.
  page: number
  perPage: number
  // How many things there are on all the pages together.
  total: number
  // What they are, such as "Songs".
  name: string
  onTurn: (page: number) => void
}

// Previous and Next, for any long list. Shows nothing when it all fits on one page.
export default function Pager({ page, perPage, total, name, onTurn }: Props) {
  if (total <= perPage) return null
  return (
    <nav className={styles.pages} aria-label={`Pages of ${name.toLowerCase()}`}>
      <button type="button" className={buttons.silver} disabled={page === 0} onClick={() => onTurn(page - 1)}>
        Previous
      </button>
      <span className={styles.count}>
        <span role="status">
          {name} {page * perPage + 1} to {Math.min((page + 1) * perPage, total)} of {total}
        </span>
        {/* Always room for three digits, unseen, so the buttons stay put however long the list is. */}
        <span aria-hidden="true">
          {name} 000 to 000 of 000
        </span>
      </span>
      <button type="button" className={buttons.silver} disabled={(page + 1) * perPage >= total} onClick={() => onTurn(page + 1)}>
        Next
      </button>
    </nav>
  )
}
