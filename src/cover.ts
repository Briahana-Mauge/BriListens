// What an <img> needs to show a cover: {...cover(album.artworkUrl, 400)}. Apple draws its covers
// at whatever size the address asks for. Ones from other sites have just the one size.
export function cover(artworkUrl: string, size: number) {
  return {
    // Wikipedia sends a cookie with every picture. Asking this way refuses it.
    crossOrigin: artworkUrl.startsWith('https://upload.wikimedia.org/') ? ('anonymous' as const) : undefined,
    src: artworkUrl.replace('100x100bb', `${size}x${size}bb`),
  }
}
