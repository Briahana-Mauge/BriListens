import { albumIcons, type Album, type IconKind } from '../albums.ts'
import Tip from './Tip.tsx'
import styles from './AlbumIcon.module.css'

// Most are drawn. The last two are emoji, because those are about people and not the CD.
const icons: Record<IconKind, { label: string; color: string } & ({ shape: string } | { emoji: string })> = {
  deluxe: { label: 'Deluxe edition', shape: 'M6 4h12l4 6-10 11L2 10z', color: styles.deluxe },
  limited: {
    label: 'Limited edition',
    shape: 'M5 2h14v3c0 3-2.5 5-5 7 2.5 2 5 4 5 7v3H5v-3c0-3 2.5-5 5-7-2.5-2-5-4-5-7z',
    color: styles.limited,
  },
  special: {
    label: 'Special edition',
    shape: 'M12 2l3 6.6 7.2.8-5.4 4.9 1.5 7.1L12 17.8l-6.3 3.6 1.5-7.1L1.8 9.4 9 8.6z',
    color: styles.special,
  },
  // A disc with a play button cut out of it.
  dvd: { label: 'Comes with a DVD', shape: 'M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zM8.5 6l10 6-10 6z', color: styles.dvd },
  // A computer screen on a stand.
  cdRom: { label: 'CD-ROM extras', shape: 'M1 2h22v15H1zM4 5v9h16V5zM7 19h10v3H7z', color: styles.cdRom },
  notes: { label: "Bri's notes", emoji: '📝', color: styles.emoji },
  comments: { label: 'Has comments', emoji: '💬', color: styles.emoji },
}

export function AlbumIcon({ kind }: { kind: IconKind }) {
  const icon = icons[kind]
  return (
    <Tip label={icon.label} className={`${styles.icon} ${icon.color}`}>
      {'emoji' in icon ? (
        icon.emoji
      ) : (
        <svg viewBox="0 0 24 24" fill="currentColor" fillRule="evenodd" aria-hidden="true">
          <path d={icon.shape} />
        </svg>
      )}
    </Tip>
  )
}

// What each icon means, for people who cannot point at one to find out.
export function IconKey({ albums }: { albums: Album[] }) {
  const used = new Set(albums.flatMap(albumIcons))
  const kinds = (Object.keys(icons) as IconKind[]).filter((kind) => used.has(kind))
  if (!kinds.length) return null
  return (
    <ul className={styles.key} aria-label="What the icons mean">
      {kinds.map((kind) => (
        <li key={kind}>
          <span aria-hidden="true">
            <AlbumIcon kind={kind} />
          </span>
          {icons[kind].label}
        </li>
      ))}
    </ul>
  )
}
