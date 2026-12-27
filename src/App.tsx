import { Link, Route, Routes } from 'react-router'
import Admin from './pages/Admin.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import NotFound from './pages/NotFound.tsx'
import Suggest from './pages/Suggest.tsx'

export default function App() {
  return (
    <>
      <header>
        <nav aria-label="Main">
          <Link to="/">Collection</Link> | <Link to="/suggest">Suggest a CD</Link>
        </nav>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Collection />} />
          <Route path="/album/:id" element={<Album />} />
          <Route path="/suggest" element={<Suggest />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
    </>
  )
}
