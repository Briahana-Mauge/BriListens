import { Link, Route, Routes } from 'react-router'
import { useAuth } from './auth.ts'
import AccountControls from './components/AccountControls.tsx'
import MotionNote from './components/MotionNote.tsx'
import About from './pages/About.tsx'
import Admin from './pages/Admin.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import NotFound from './pages/NotFound.tsx'
import Suggest from './pages/Suggest.tsx'

export default function App() {
  const { isOwner } = useAuth()

  return (
    <>
      <header>
        <nav aria-label="Main">
          <Link to="/">Collection</Link> | <Link to="/about">About</Link> | <Link to="/suggest">Suggest a CD</Link>
          {isOwner && (
            <>
              {' '}
              | <Link to="/admin">Admin</Link>
            </>
          )}
        </nav>
        <AccountControls />
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Collection />} />
          <Route path="/album/:id" element={<Album />} />
          <Route path="/about" element={<About />} />
          <Route path="/suggest" element={<Suggest />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer>
        <MotionNote />
      </footer>
    </>
  )
}
