import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import styles from './App.module.css'
import { useAuth } from './auth.ts'
import AccountControls from './components/AccountControls.tsx'
import Logo from './components/Logo.tsx'
import MotionNote from './components/MotionNote.tsx'
import About from './pages/About.tsx'
import Admin from './pages/Admin.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import NotFound from './pages/NotFound.tsx'
import Suggest from './pages/Suggest.tsx'

export default function App() {
  const { user, isOwner } = useAuth()
  const { pathname } = useLocation()

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.home} aria-label="BriListens home">
          <Logo />
        </Link>
        <nav className={styles.nav} aria-label="Main">
          <NavLink to="/" end>
            Collection
          </NavLink>
          <NavLink to="/about">About</NavLink>
          <NavLink to="/suggest">Suggest</NavLink>
          {isOwner && <NavLink to="/admin">Admin</NavLink>}
        </nav>
        {/* Visitors have nothing to sign in for yet, so I sign in from /admin. */}
        {(user || pathname === '/admin') && <AccountControls />}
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
