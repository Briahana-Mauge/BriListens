import styles from './FilterSelect.module.css'

interface Props {
  label: string
  allLabel: string
  value: string
  options: (string | number)[]
  // Extra words to show after an option.
  notes?: Map<string | number, string>
  onChange: (value: string) => void
}

export default function FilterSelect({ label, allLabel, value, options, notes, onChange }: Props) {
  return (
    <label className={styles.filter}>
      {label}
      <select
        className={value ? styles.active : undefined}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{allLabel}</option>
        {options.map((item) => (
          <option key={item} value={item}>
            {item}
            {notes?.has(item) && ` (${notes.get(item)})`}
          </option>
        ))}
      </select>
    </label>
  )
}
