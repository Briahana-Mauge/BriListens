import { labelGroups, statusMeanings, statusNames } from '../suggestions.ts'
import styles from './LabelKey.module.css'

// Opens to show what each label on a suggestion means, in the same order as the buttons.
export default function LabelKey({ forAdmin = false }: { forAdmin?: boolean }) {
  return (
    <details className={styles.key}>
      <summary>What do the labels mean?</summary>
      <dl>
        {labelGroups.flatMap(({ statuses }) => statuses).map((status) => (
          <div key={status}>
            <dt>{forAdmin && status === 'secondListen' ? 'Passed' : statusNames[status]}</dt>
            <dd>
              {forAdmin && status === 'secondListen'
                ? `Not for you. Everyone else sees "${statusNames.secondListen}".`
                : statusMeanings[status]}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  )
}
