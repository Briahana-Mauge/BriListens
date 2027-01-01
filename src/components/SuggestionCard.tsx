import type { SuggestedAlbum, Suggestion } from '../suggestions.ts'
import FlatCover from './FlatCover.tsx'
import styles from './SuggestionCard.module.css'
import { SuggestionLabel, TakeBack } from './SuggestionParts.tsx'

interface Props {
  album: SuggestedAlbum
  ownedId?: string
  // The visitor's own suggestion of this album, which they can take back.
  mine?: Suggestion
  onRemove: (id: string) => void
}

// One cover in the grid. A long reason is cut short, and the carousel shows all of it.
export default function SuggestionCard({ album, ownedId, mine, onRemove }: Props) {
  const withReason = album.from.find((item) => item.reason)

  return (
    <li className={styles.card}>
      <FlatCover album={album} />
      <div>
        <h3>{album.title}</h3>
        <p>{album.artist}</p>
      </div>
      <p>
        <SuggestionLabel album={album} ownedId={ownedId} />
      </p>
      {withReason && <blockquote>{withReason.reason}</blockquote>}
      <p className={styles.from}>From {album.from.length > 1 ? `${album.from.length} people` : album.from[0].username}</p>
      {mine && (
        <p className={styles.from}>
          <TakeBack title={album.title} onDelete={() => onRemove(mine.id)} />
        </p>
      )}
    </li>
  )
}
