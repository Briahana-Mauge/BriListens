import type { Album } from './albums.ts'

// The names a CD goes under in the artist filter. Most CDs have just one.
export function artistNames(album: Album) {
  return album.filterArtists ?? [album.artist]
}

// For A to Z order. Symbols come first, then numbers, then letters, so *NSYNC is at the top.
export function compareNames(a: string, b: string) {
  return a.localeCompare(b, undefined, { numeric: true })
}

// Uses the name an artist is filed under, so Lil' Bow Wow and Bow Wow sit together.
export function compareArtists(a: Album, b: Album) {
  return compareNames(artistNames(a)[0], artistNames(b)[0])
}

// Lets "lil romeo" match "Lil' Romeo", "nsync" match "*NSYNC", and "beyonce" match "Beyoncé".
export function plainText(text: string) {
  return text
    // Splits é into e and its accent, then drops the accent.
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/['’*.]/g, '')
    .trim()
}

// True when every word is in there somewhere, so "chris brown fame" finds F.A.M.E. by Chris Brown.
export function hasWords(text: string, search: string) {
  const plain = plainText(text)
  return plainText(search)
    .split(/\s+/)
    .every((word) => plain.includes(word))
}

// Every other name an artist has used, pointing to the name I file them under:
// "Lil' Romeo" to "Romeo Miller". It only takes one CD to teach the whole site.
export function otherArtistNames(albums: Album[]) {
  const filedUnder = new Set(albums.flatMap(artistNames).map(plainText))
  const found = new Map<string, { name: string; artist: string }>()
  for (const album of albums) {
    const names = artistNames(album)
    // With two artists on a CD, there is no telling whose other name it is.
    if (names.length !== 1) continue
    // "Various Artists" is not another name for the artist I filed a compilation under.
    const printed = album.isCompilation ? [] : [album.artist]
    for (const name of [...printed, ...(album.otherNames ?? [])]) {
      const plain = plainText(name)
      // Skips spellings that only differ by an apostrophe, so nobody is listed twice.
      if (!filedUnder.has(plain) && !found.has(plain)) found.set(plain, { name, artist: names[0] })
    }
  }
  return [...found.values()]
}

// Symbols and numbers share one spot at the front, the way the collection is sorted.
export function letterOf(name: string) {
  const first = name.normalize('NFD')[0]?.toUpperCase() ?? ''
  return /[A-Z]/.test(first) ? first : '#'
}
