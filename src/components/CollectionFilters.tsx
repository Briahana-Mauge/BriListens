import { useState, type ReactNode } from 'react'
import buttons from './Button.module.css'
import FilterSelect from './FilterSelect.tsx'
import styles from './CollectionFilters.module.css'

export interface Filter {
  label: string
  // What the menu says when nothing is picked.
  allLabel: string
  value: string
  options: (string | number)[]
  notes?: Map<string | number, string>
  onChange: (value: string) => void
}

interface Props {
  search: string
  onSearch: (search: string) => void
  filters: Filter[]
  sort: Filter
  onClear: () => void
  // The A to Z row, when the order has one.
  letters?: ReactNode
  // Keeps that row on phones, where it is left out until one is picked.
  isLetterPicked: boolean
}

// Every filter is in one silver bar where there is room, and behind a button on smaller screens.
// Both are here, and the CSS shows one of them.
export default function CollectionFilters({ search, onSearch, filters, sort, onClear, letters, isLetterPicked }: Props) {
  const [open, setOpen] = useState(false)
  // Each one in use, with a way to take it off.
  const inUse = filters.filter(({ value }) => value).map(({ label, value, onChange }) => ({ label, value, remove: () => onChange('') }))

  return (
    <section className={styles.filters} aria-label="Search and filters">
      <div className={styles.line}>
        <div className={styles.search}>
          <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
            <path
              d="M8.5 2.5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM13 13l4.5 4.5"
              fill="none"
              stroke="#5b6880"
              strokeWidth="2.3"
              strokeLinecap="round"
            />
          </svg>
          <input
            type="search"
            aria-label="Search by album, artist, or UPC"
            placeholder="Search by album, artist, or UPC"
            value={search}
            onChange={(event) => onSearch(event.target.value)}
          />
        </div>
        <button
          type="button"
          className={open || inUse.length > 0 ? `${buttons.silver} ${buttons.blue} ${styles.toggle}` : `${buttons.silver} ${styles.toggle}`}
          aria-expanded={open}
          aria-controls="filter-options"
          onClick={() => setOpen(!open)}
        >
          Filters
          {inUse.length > 0 && <span className={styles.badge}>{inUse.length}</span>}
          <svg viewBox="0 0 12 8" width="12" height="8" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            <path d={open ? 'M1 7l5-5 5 5' : 'M1 1l5 5 5-5'} />
          </svg>
        </button>
        <div className={styles.sort}>
          <FilterSelect {...sort} look="hiddenLabel" />
        </div>
      </div>

      <div id="filter-options" className={styles.panel} hidden={!open}>
        {filters.map((filter) => (
          <FilterSelect key={filter.label} {...filter} />
        ))}
      </div>

      <div className={[styles.bar, letters && styles.hasLetters, isLetterPicked && styles.inUse].filter(Boolean).join(' ')}>
        <div className={styles.menus}>
          {filters.map((filter) => (
            <FilterSelect key={filter.label} {...filter} allLabel={filter.label} look="bar" />
          ))}
        </div>
        {letters}
      </div>

      {inUse.length > 0 && (
        <div className={styles.tags}>
          {inUse.map(({ label, value, remove }) => (
            <button key={label} type="button" onClick={remove} aria-label={`Remove ${label}: ${value}`}>
              {value}
              <svg viewBox="0 0 10 10" width="10" height="10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
              </svg>
            </button>
          ))}
          <button type="button" className={`${buttons.link} ${styles.clear}`} onClick={onClear}>
            Clear all
          </button>
        </div>
      )}
    </section>
  )
}
