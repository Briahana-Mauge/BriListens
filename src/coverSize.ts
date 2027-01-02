// How big the covers are on the collection page. A list is for reading instead.
export type CoverSize = 'small' | 'medium' | 'large' | 'list'

const savedAs = 'coverSize'

// The last one picked in this browser. Some browsers can block saving, and then it is just medium.
export function savedSize(): CoverSize {
  try {
    const saved = localStorage.getItem(savedAs)
    return saved === 'small' || saved === 'large' || saved === 'list' ? saved : 'medium'
  } catch {
    return 'medium'
  }
}

export function saveSize(size: CoverSize) {
  try {
    localStorage.setItem(savedAs, size)
  } catch {
    // It still works for this visit.
  }
}

const pagesSavedAs = 'collectionPages'

// Whether the albums are split into pages. They are until someone turns it off.
export function savedPages() {
  try {
    return localStorage.getItem(pagesSavedAs) !== 'off'
  } catch {
    return true
  }
}

export function savePages(on: boolean) {
  try {
    localStorage.setItem(pagesSavedAs, on ? 'on' : 'off')
  } catch {
    // It still works for this visit.
  }
}
