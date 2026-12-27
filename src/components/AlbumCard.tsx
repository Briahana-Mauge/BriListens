import { useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import type { Album } from '../albums.ts'
import styles from './AlbumCard.module.css'

export default function AlbumCard({ album }: { album: Album }) {
    const navigate = useNavigate()
    const [opening, setOpening] = useState(false)

    function openAlbum(event: MouseEvent) {
        // New tabs and people who turned off motion get the ordinary link.
        if (event.metaKey || event.ctrlKey || event.shiftKey) return
        if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
        event.preventDefault()
        if (opening) return
        setOpening(true)
        // Matches the 0.5s slide in AlbumCard.module.css.
        setTimeout(() => navigate(`/album/${album.id}`), 500)
    }

    return (
        <Link
            to={`/album/${album.id}`}
            className={opening ? `${styles.card} ${styles.opening}` : styles.card}
            onClick={openAlbum}
        >
            {album.artworkUrl && (
                <span className={styles.case}>
                    <img src={album.artworkUrl.replace('100x100bb', '400x400bb')} alt="" width={200} height={200} />
                </span>
            )}
            <span className={styles.title}>{album.title}</span>
            <span className={styles.details}>
                {album.artist}, {album.year}
            </span>
        </Link>
    )
}
