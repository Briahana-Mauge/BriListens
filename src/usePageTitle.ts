import { useEffect } from 'react'

// Names the browser tab after the page, which also tells screen readers where they are.
export function usePageTitle(title?: string) {
  useEffect(() => {
    document.title = title ? `${title} | BriListens` : 'BriListens'
  }, [title])
}
