import { Link, NavLink, Route, Routes, useLocation } from 'react-router'
import styles from './App.module.css'
import { useAuth } from './auth.ts'
import AccountControls from './components/AccountControls.tsx'
import BackToTop from './components/BackToTop.tsx'
import Logo from './components/Logo.tsx'
import MotionNote from './components/MotionNote.tsx'
import About from './pages/About.tsx'
import Admin from './pages/Admin.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import NotFound from './pages/NotFound.tsx'
import Suggest from './pages/Suggest.tsx'

export default function App() {
  const { user, loading, isOwner } = useAuth()
  const { pathname } = useLocation()

  return (
    <>
      <header className={styles.header}>
        <Link to="/" className={styles.home} aria-label="BriListens home">
          <Logo />
        </Link>
        <div className={styles.right}>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/" end>
              Collection
            </NavLink>
            <NavLink to="/about">About</NavLink>
            <NavLink to="/suggest">Suggest</NavLink>
            {isOwner && <NavLink to="/admin">Admin</NavLink>}
          </nav>
          {/* Visitors have nothing to sign in for yet, so this only links to my sign-in page. */}
          {user || pathname === '/admin' ? (
            <AccountControls />
          ) : (
            !loading && (
              <p className={styles.signIn}>
                Admin? <Link to="/admin">Sign in</Link>
              </p>
            )
          )}
        </div>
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
      <BackToTop />
    </>
  )
}
