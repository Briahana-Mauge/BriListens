import { usePageTitle } from '../usePageTitle.ts'

export default function NotFound() {
  usePageTitle('Page not found')
  return (
    <>
      <h1>Page not found</h1>
      <p>There is nothing at this address.</p>
    </>
  )
}
