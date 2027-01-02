import { useLayoutEffect, useRef, useState } from 'react'

// How many columns a grid has right now, for filling whole rows. Measured before anything shows, and
// again when the window or the grid's style changes. Give the ref to the grid.
export function useColumns(style: string) {
  const ref = useRef<HTMLUListElement>(null)
  const [columns, setColumns] = useState(1)

  useLayoutEffect(() => {
    const grid = ref.current
    if (!grid) return
    const measure = () => setColumns(Math.max(1, getComputedStyle(grid).gridTemplateColumns.split(' ').length))
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(grid)
    return () => observer.disconnect()
  }, [style])

  return [ref, columns] as const
}
