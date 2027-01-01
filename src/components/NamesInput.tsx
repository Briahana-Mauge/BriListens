import { useId, useState, type KeyboardEvent } from 'react'
import styles from './NamesInput.module.css'

interface Props {
  value: string
  // Names already used on other CDs.
  known: string[]
  required?: boolean
  onChange: (value: string) => void
}

// A box for one or more names with commas between them. It suggests names I have used
// before, so "Jive Records" is always spelled the same way. The list is part of the page
// because some browsers draw their own in the wrong place.
export default function NamesInput({ value, known, required, onChange }: Props) {
  const id = useId()
  const [open, setOpen] = useState(false)
  // The highlighted suggestion, or -1 for none.
  const [active, setActive] = useState(-1)

  // Only the name after the last comma is being typed. The rest stays as it is.
  const before = value.match(/^.*,\s*/)?.[0] ?? ''
  const typing = value.slice(before.length).trim().toLowerCase()
  const used = before.split(',').map((name) => name.trim().toLowerCase())
  const matches = known.filter((name) => {
    const plain = name.toLowerCase()
    return typing !== '' && plain.includes(typing) && plain !== typing && !used.includes(plain)
  })
  // Names that start with what I typed are the likeliest.
  const starts = (name: string) => name.toLowerCase().startsWith(typing)
  const suggestions = [...matches.filter(starts), ...matches.filter((name) => !starts(name))].slice(0, 6)
  const isOpen = open && suggestions.length > 0

  function pick(name: string) {
    onChange(before + name)
    setOpen(false)
    setActive(-1)
  }

  function handleKey(event: KeyboardEvent) {
    if (!isOpen) return
    const last = suggestions.length - 1
    if (event.key === 'ArrowDown') setActive(active >= last ? 0 : active + 1)
    else if (event.key === 'ArrowUp') setActive(active <= 0 ? last : active - 1)
    else if (event.key === 'Enter' && active >= 0) pick(suggestions[active])
    else if (event.key === 'Escape') setOpen(false)
    else return
    // Stops Enter from saving the form, and the arrows from moving the cursor.
    event.preventDefault()
  }

  return (
    <span className={styles.wrap}>
      <input
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={`${id}-list`}
        aria-autocomplete="list"
        aria-activedescendant={isOpen && active >= 0 ? `${id}-${active}` : undefined}
        autoComplete="off"
        required={required}
        value={value}
        onChange={(event) => {
          onChange(event.target.value)
          setOpen(true)
          setActive(-1)
        }}
        onKeyDown={handleKey}
        onBlur={() => setOpen(false)}
      />
      {isOpen && (
        <ul id={`${id}-list`} role="listbox" aria-label="Suggestions" className={styles.list}>
          {suggestions.map((name, index) => (
            <li
              key={name}
              id={`${id}-${index}`}
              role="option"
              aria-selected={index === active}
              className={index === active ? styles.active : undefined}
              // Keeps the cursor in the box, which would otherwise close the list before the click counts.
              onMouseDown={(event) => event.preventDefault()}
              onClick={(event) => {
                event.preventDefault()
                pick(name)
              }}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </span>
  )
}
