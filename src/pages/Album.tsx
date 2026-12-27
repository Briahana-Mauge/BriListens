import { useParams } from 'react-router'

export default function Album() {
  const { id } = useParams()
  return (
    <>
      <h1>Album</h1>
      <p>Details for album {id} are coming soon.</p>
    </>
  )
}
