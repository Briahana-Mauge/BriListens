import { savePages, saveSize, type CoverSize } from '../coverSize.ts'
import styles from './SizePicker.module.css'
import tips from './Tip.module.css'

// How many squares go across in each picture. More of them means smaller albums.
const sizes: { id: CoverSize; label: string; across: number }[] = [
  { id: 'small', label: 'Small albums', across: 3 },
  { id: 'medium', label: 'Medium albums', across: 2 },
  { id: 'large', label: 'Large albums', across: 1 },
  // Lines instead of squares.
  { id: 'list', label: 'List', across: 0 },
]

interface Props {
  size: CoverSize
  onPick: (size: CoverSize) => void
  hasPages: boolean
  onPages: (on: boolean) => void
}

export default function SizePicker({ size, onPick, hasPages, onPages }: Props) {
  function pick(next: CoverSize) {
    onPick(next)
    saveSize(next)
  }

  return (
    <div className={styles.options}>
      <div className={styles.sizes} role="group" aria-label="Show albums as">
        {sizes.map(({ id, label, across }) => {
          const square = (18 - (across - 1) * 2) / across
          return (
            <button key={id} type="button" className={tips.tip} aria-label={label} data-tip={label} aria-pressed={id === size} onClick={() => pick(id)}>
              <svg viewBox="0 0 18 18" width="18" height="18" fill="currentColor" aria-hidden="true">
                {across === 0 && <path d="M0 2h18v2.5H0zM0 7.75h18v2.5H0zM0 13.5h18V16H0z" />}
                {Array.from({ length: across * across }, (_, spot) => (
                  <rect
                    key={spot}
                    x={(spot % across) * (square + 2)}
                    y={Math.floor(spot / across) * (square + 2)}
                    width={square}
                    height={square}
                    rx="1"
                  />
                ))}
              </svg>
            </button>
          )
        })}
      </div>
      <button
        type="button"
        className={`${styles.pages} ${tips.tip}`}
        aria-label="Pages"
        aria-pressed={hasPages}
        data-tip={hasPages ? 'Pages are on' : 'Pages are off'}
        onClick={() => {
          onPages(!hasPages)
          savePages(!hasPages)
        }}
      >
        {/* An open book. */}
        <svg viewBox="0 0 18 18" width="18" height="18" fill="currentColor" aria-hidden="true">
          <path d="M8.2 3.4C6.2 2 3.4 1.6 0 2v12.6c3.4-.4 6.2 0 8.2 1.4zM9.8 3.4C11.8 2 14.6 1.6 18 2v12.6c-3.4-.4-6.2 0-8.2 1.4z" />
        </svg>
      </button>
    </div>
  )
}
