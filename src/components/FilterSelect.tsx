interface Props {
  label: string
  allLabel: string
  value: string
  options: (string | number)[]
  onChange: (value: string) => void
}

export default function FilterSelect({ label, allLabel, value, options, onChange }: Props) {
  return (
    <div>
        <label>
          {label}: {' '}
          <select value={value} onChange={(event) => onChange(event.target.value)}>
            <option value="">{allLabel}</option>{options.map((item) => (
              <option key={item} value={item}>{item}</option>
            ))}
          </select>
        </label >
      </div>
  )
}