import { Link } from 'react-router'
import type { Album } from '../albums.ts'

export default function
    AlbumCard({ album }: { album: Album }) {
    return (
        <Link to={`/album/${album.id}`}>
            {album.artworkUrl && <img src={album.artworkUrl} alt="" width={200} height={200} />}
            {album.title} by {album.artist}
        </Link>
    )
}
