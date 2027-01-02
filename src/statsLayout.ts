// How someone arranged the Stats page. Which boxes, in what order, and how wide.

export const boxNames = {
  albums: 'Album count',
  years: 'Years of music',
  debuts: 'Debut albums',
  crowned: 'Crowned songs',
  decades: 'Decades',
  genres: 'Top genres',
  artists: 'Most collected artists',
  labels: 'Most collected labels',
  earliest: 'Earliest release',
  latest: 'Latest release',
  newest: 'Newest addition',
  deep: 'Deep in the discography',
  once: 'So good, they only did it once',
  clean: 'Clean or explicit?',
  disagree: 'Where we disagree',
  random: 'Random CD',
}
export type BoxId = keyof typeof boxNames

// How many of the four columns it takes: small, medium, or large.
export type Width = 1 | 2 | 4
export interface Box {
  id: BoxId
  width: Width
}

// In Firestore each box is text, such as "artists:4", which is easy for the rules to check.
export interface SavedLayout {
  name: string
  color: string
  boxes: string[]
}
export interface Saved {
  layouts: SavedLayout[]
  // The one they used last. -1 is the default layout.
  showing: number
}

export const mostLayouts = 2
export const longestName = 30
export const defaultName = 'Default layout'

// The words are dark on the light ones and white on the dark ones. Silver is the usual card.
export const cardColors: { name: string; color?: string; isDark?: boolean }[] = [
  { name: 'Silver' },
  { name: 'Blue', color: '#cfdfff' },
  { name: 'Aqua', color: '#c4eef2' },
  { name: 'Green', color: '#cdeedd' },
  { name: 'Lime', color: '#e3f2b8' },
  { name: 'Gold', color: '#fbe9a6' },
  { name: 'Peach', color: '#ffdcc2' },
  { name: 'Coral', color: '#ffcfc9' },
  { name: 'Pink', color: '#ffd3e6' },
  { name: 'Purple', color: '#e2d6ff' },
  { name: 'Midnight', color: '#1b2438', isDark: true },
  { name: 'Navy', color: '#16397f', isDark: true },
  { name: 'Plum', color: '#4a1f5c', isDark: true },
  { name: 'Burgundy', color: '#6a1830', isDark: true },
  { name: 'Forest', color: '#17452f', isDark: true },
  { name: 'Black', color: '#121212', isDark: true },
]

const isBoxId = (id: string): id is BoxId => Object.hasOwn(boxNames, id)

// Skips anything it does not know, such as a box that is no longer on the page.
export function readBoxes(boxes: string[]): Box[] {
  const seen = new Set<string>()
  return boxes.flatMap((box) => {
    const [id, size] = box.split(':')
    const width = Number(size)
    if (!isBoxId(id) || seen.has(id) || (width !== 1 && width !== 2 && width !== 4)) return []
    seen.add(id)
    return [{ id, width }]
  })
}
export const writeBoxes = (boxes: Box[]) => boxes.map(({ id, width }) => `${id}:${width}`)

const layout = (boxes: string) => readBoxes(boxes.split(' '))

export const starts: { name: string; boxes: Box[] }[] = [
  {
    name: defaultName,
    boxes: layout(
      'albums:1 years:1 debuts:1 crowned:1 decades:2 genres:2 artists:2 labels:2 earliest:2 latest:2 newest:2 deep:2 once:4 clean:2 disagree:2 random:4',
    ),
  },
  {
    name: 'Artists first',
    boxes: layout(
      'artists:4 once:4 deep:2 labels:2 albums:1 debuts:1 years:1 crowned:1 genres:2 decades:2 earliest:2 latest:2 newest:2 clean:2 disagree:2 random:2',
    ),
  },
  {
    name: 'Covers first',
    boxes: layout(
      'random:4 earliest:1 latest:1 newest:1 deep:1 once:4 artists:2 genres:2 decades:2 labels:2 albums:1 years:1 debuts:1 crowned:1 clean:2 disagree:2',
    ),
  },
  { name: 'Just the numbers', boxes: layout('albums:1 years:1 debuts:1 crowned:1 decades:4 genres:2 artists:2 labels:2 clean:2') },
]
export const defaultBoxes = starts[0].boxes

// Stretches the boxes in a row that isn't full, so there are no holes in the page.
export function fillRows(widths: number[]): number[] {
  const filled = [...widths]
  let start = 0
  let used = 0
  const close = (end: number) => {
    if (used === 0 || used === 4) return
    // Two the same size share the row. Otherwise the last one takes what is left.
    if (end - start === 2 && filled[start] === filled[start + 1]) filled[start] = filled[start + 1] = 2
    else filled[end - 1] += 4 - used
  }
  widths.forEach((width, index) => {
    if (used + width > 4) {
      close(index)
      start = index
      used = 0
    }
    used += width
  })
  close(widths.length)
  return filled
}

export function moveBox(boxes: Box[], from: number, to: number): Box[] {
  const moved = [...boxes]
  const [box] = moved.splice(from, 1)
  moved.splice(to, 0, box)
  return moved
}

// What to tell them when a name can't be used, or null when it can. `except` is the one being renamed.
export function nameProblem(name: string, layouts: SavedLayout[], except: number): string | null {
  const wanted = name.trim().toLowerCase()
  if (!wanted) return 'Give your layout a name.'
  const taken = [defaultName, ...layouts.filter((_, index) => index !== except).map((saved) => saved.name)]
  return taken.some((other) => other.toLowerCase() === wanted) ? 'You already have a layout with that name.' : null
}

// Such as "My layout", then "My layout 2".
export function newName(layouts: SavedLayout[]): string {
  let name = 'My layout'
  for (let number = 2; nameProblem(name, layouts, -1); number++) name = `My layout ${number}`
  return name
}
