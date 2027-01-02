import { cover } from '../cover.ts'
import { useEffect, useRef, useState, type MouseEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import { albumIcons, type Album } from '../albums.ts'
import styles from './AlbumCard.module.css'
import InsertsReminder from './InsertsReminder.tsx'
import ScratchedReminder from './ScratchedReminder.tsx'
import OnlyYou from './OnlyYou.tsx'
import { AlbumIcon } from './AlbumIcon.tsx'
import ExplicitTitle from './ExplicitTitle.tsx'

type Props = {
    album: Album
    isOwner: boolean
    isFirst?: boolean
    // Sharper pictures, for a page that sets --size to show them bigger.
    isBig?: boolean
}

export default function AlbumCard({ album, isOwner, isFirst = false, isBig = false }: Props) {
    const size = isBig ? 300 : 200
    const navigate = useNavigate()
    const [opening, setOpening] = useState(false)
    const card = useRef<HTMLAnchorElement>(null)
    const [peeking, setPeeking] = useState(false)

    // Phones have no hover, so the disc peeks out while its CD is near the middle of the screen.
    // The area sits a little low so the last CD on the page can reach it.
    useEffect(() => {
        const canPeek = window.matchMedia('(hover: none) and (prefers-reduced-motion: no-preference)').matches
        if (!card.current || !canPeek) return
        const observer = new IntersectionObserver(
            (entries) => setPeeking(entries[entries.length - 1].intersectionRatio >= 0.6),
            { rootMargin: '-35% 0px -15% 0px', threshold: 0.6 },
        )
        observer.observe(card.current)
        return () => observer.disconnect()
    }, [])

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
            ref={card}
            className={[styles.card, peeking && styles.peeking, opening && styles.opening].filter(Boolean).join(' ')}
            onClick={openAlbum}
        >
            {album.artworkUrl && (
                <span className={album.discCount ? `${styles.case} ${styles.double}` : styles.case}>
                    {/* The first few load right away, and the rest as people scroll to them. */}
                    <img
                        loading={isFirst ? 'eager' : 'lazy'}
                        fetchPriority={isFirst ? 'high' : 'auto'}
                        {...cover(album.artworkUrl, size * 2)}
                        // Smaller ones for screens that are not extra sharp.
                        srcSet={`${cover(album.artworkUrl, size).src} 1x, ${cover(album.artworkUrl, size * 2).src} 2x`}
                        alt=""
                        width={200}
                        height={200}
                    />
                </span>
            )}
            {isOwner && (album.needsInserts || album.doesNotPlay || album.isPrivate) && (
                <span className={styles.reminder}>
                    {album.isPrivate && <OnlyYou />} {album.needsInserts && <InsertsReminder />} {album.doesNotPlay && <ScratchedReminder />}
                </span>
            )}
            <span className={styles.title}>
                <ExplicitTitle title={album.title} isExplicit={album.explicitness === 'explicit'}>
                    {albumIcons(album).map((kind) => (
                        <span key={kind} className={styles.icon}>
                            <AlbumIcon kind={kind} />
                        </span>
                    ))}
                </ExplicitTitle>
            </span>
            <span className={styles.details}>
                {album.artist}, {album.year}
                {album.discCount && ` · ${album.discCount} disc set`}
            </span>
        </Link>
    )
}
