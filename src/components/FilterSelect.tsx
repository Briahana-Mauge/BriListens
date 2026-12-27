import styles from './FilterSelect.module.css'

interface Props {
  label: string
  allLabel: string
  value: string
  options: (string | number)[]
  onChange: (value: string) => void
}

export default function FilterSelect({ label, allLabel, value, options, onChange }: Props) {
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
          </option>
        ))}
      </select>
    </label>
  )
}
