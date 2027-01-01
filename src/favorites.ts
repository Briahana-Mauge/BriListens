import type { Album } from './albums.ts'
import { compareNames } from './artists.ts'
import { getSongs, type AppleTrack } from './apple.ts'
import { readExtraSong } from './trackOrder.ts'

export interface FavoriteSong {
  key: string
  title: string
  album: Album
  // Left out when Apple does not have the song.
  preview?: AppleTrack
  isExplicit: boolean
}

// Every song I gave a crown, in the same order as the albums. Asks Apple for many songs
// at once, because it only allows about 20 requests a minute.
export async function getFavoriteSongs(albums: Album[]): Promise<FavoriteSong[]> {
  const picks = albums.flatMap((album) => {
    const typed = (album.extraTracks ?? []).map(readExtraSong)
    return (album.favoriteSongs ?? []).map((name) => {
      // Saved as Apple's ID, or as the title of a song I typed in.
      const mine = typed.find((song) => song.title === name)
      return { album, name, title: mine?.title, appleId: mine ? mine.previewId : Number(name) }
    })
  })

  const ids = [...new Set(picks.flatMap(({ appleId }) => appleId || []))]
  const groups = Array.from({ length: Math.ceil(ids.length / 100) }, (_, index) => ids.slice(index * 100, (index + 1) * 100))
  const found = (await Promise.all(groups.map(getSongs))).flat()

  const named = picks.flatMap(({ album, name, title, appleId }) => {
    const preview = found.find((track) => track.trackId === appleId)
    const shownTitle = title ?? preview?.trackName
    // Without a title from me or Apple, there is nothing to show.
    if (!shownTitle) return []
    // My own labels come first, the same as on the album page.
    const appleSaysSo = preview?.trackExplicitness === 'explicit'
    const isExplicit = title
      ? appleSaysSo || Boolean(album.explicitSongs?.includes(title))
      : (album.explicitTrackIds?.includes(Number(name)) ?? appleSaysSo)
    return { key: `${album.id}-${name}`, title: shownTitle, album, preview, isExplicit }
  })
  // Each album's songs go by title, not by which crown I clicked first.
  return albums.flatMap((album) =>
    named.filter((song) => song.album === album).sort((a, b) => compareNames(a.title, b.title)),
  )
}
