import styles from './LetterBar.module.css'

interface Props {
  // What the letters go by, for screen readers.
  by: 'Artists' | 'Albums'
  // Only the ones I have, with # for numbers and symbols.
  letters: string[]
  // Empty for all of them.
  picked: string
  onPick: (letter: string) => void
}

// Shows only the CDs under one letter. Clicking it again brings everyone back.
export default function LetterBar({ by, letters, picked, onPick }: Props) {
  return (
    <div className={picked ? `${styles.letters} ${styles.inUse}` : styles.letters} role="group" aria-label={`${by} by letter`}>
      <button type="button" aria-pressed={!picked} onClick={() => onPick('')}>
        All
      </button>
      {letters.map((letter) => (
        <button
          key={letter}
          type="button"
          aria-label={letter === '#' ? 'Numbers and symbols' : letter}
          aria-pressed={letter === picked}
          onClick={() => onPick(letter === picked ? '' : letter)}
        >
          {letter}
        </button>
      ))}
    </div>
  )
}
