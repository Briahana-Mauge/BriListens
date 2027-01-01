import { lazy, Suspense } from 'react'
import { Link, NavLink, Route, Routes } from 'react-router'
import styles from './App.module.css'
import { useAuth } from './auth.ts'
import AccountControls from './components/AccountControls.tsx'
import BackToTop from './components/BackToTop.tsx'
import Logo from './components/Logo.tsx'
import MotionNote from './components/MotionNote.tsx'
import { useWaitingCounts } from './useWaitingCount.ts'
import About from './pages/About.tsx'
import Account from './pages/Account.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import Favorites from './pages/Favorites.tsx'
import NotFound from './pages/NotFound.tsx'
import Privacy from './pages/Privacy.tsx'
import Stats from './pages/Stats.tsx'
import Suggest from './pages/Suggest.tsx'

// Only I use it, so nobody else has to download it.
const Admin = lazy(() => import('./pages/Admin.tsx'))

export default function App() {
  const { isOwner } = useAuth()
  const { comments, suggestions } = useWaitingCounts(isOwner)
  const waiting = comments + suggestions

  return (
    <>
      <header className={styles.header}>
        <Logo />
        <div className={styles.right}>
          <nav className={styles.nav} aria-label="Main">
            <NavLink to="/" end>
              Collection
            </NavLink>
            <NavLink to="/favorites">Favorites</NavLink>
            <NavLink to="/stats">Stats</NavLink>
            <NavLink to="/suggest">Suggest</NavLink>
            <NavLink to="/about">About</NavLink>
            {isOwner && <NavLink to="/admin">Admin{waiting > 0 && ` (${waiting})`}</NavLink>}
          </nav>
          <AccountControls />
        </div>
      </header>
      <main>
        <Routes>
          <Route path="/" element={<Collection />} />
          <Route path="/album/:id" element={<Album />} />
          <Route path="/favorites" element={<Favorites />} />
          <Route path="/about" element={<About />} />
          <Route path="/account" element={<Account />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/stats" element={<Stats />} />
          <Route path="/suggest" element={<Suggest />} />
          <Route path="/admin" element={<Suspense fallback={<p role="status">Loading...</p>}><Admin /></Suspense>} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      <footer>
        <MotionNote />
        <p className={styles.credit}>
          <Link to="/privacy">Privacy</Link>
          <span>
            Built by <a href="https://bricoded.com">BriCoded</a>
          </span>
        </p>
        <p className={styles.covers}>Album covers and previews provided courtesy of iTunes.</p>
      </footer>
      <BackToTop />
    </>
  )
}
