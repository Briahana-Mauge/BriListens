import { lazy, Suspense, useLayoutEffect, useRef } from 'react'
import { Link, NavLink, Route, Routes, useLocation, useNavigationType } from 'react-router'
import styles from './App.module.css'
import { useCountVisits } from './analytics.ts'
import { useAuth } from './auth.ts'
import AccountControls from './components/AccountControls.tsx'
import BackToTop from './components/BackToTop.tsx'
import CountMe from './components/CountMe.tsx'
import Logo from './components/Logo.tsx'
import MotionNote from './components/MotionNote.tsx'
import { useWaitingCounts } from './useWaitingCount.ts'
import About from './pages/About.tsx'
import Account from './pages/Account.tsx'
import Album from './pages/Album.tsx'
import Collection from './pages/Collection.tsx'
import Contact from './pages/Contact.tsx'
import Favorites from './pages/Favorites.tsx'
import MyCds from './pages/MyCds.tsx'
import NotFound from './pages/NotFound.tsx'
import Privacy from './pages/Privacy.tsx'
import Stats from './pages/Stats.tsx'
import Suggest from './pages/Suggest.tsx'

// Only I use it, so nobody else has to download it.
const Admin = lazy(() => import('./pages/Admin.tsx'))

// Every new page starts at the top. Going back or forward is left to the browser, which returns
// to the same spot.
function useStartAtTop() {
  const { pathname } = useLocation()
  const how = useNavigationType()
  const last = useRef(pathname)
  useLayoutEffect(() => {
    if (pathname === last.current) return
    last.current = pathname
    if (how !== 'POP') window.scrollTo(0, 0)
  }, [pathname, how])
}

export default function App() {
  useStartAtTop()
  const { loading, isOwner } = useAuth()
  useCountVisits(loading, isOwner)
  const { comments, suggestions } = useWaitingCounts(isOwner)
  const waiting = comments + suggestions

  return (
    <>
      <header className={styles.header}>
        <Logo />
        <div className={styles.right}>
          <nav className={`${styles.nav} ${isOwner ? styles.withAdmin : ''}`} aria-label="Main">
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
          <Route path="/my-cds" element={<MyCds />} />
          <Route path="/contact" element={<Contact />} />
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
          <Link to="/contact">Contact</Link>
          <Link to="/privacy">Privacy</Link>
          <span>
            Built by <a href="https://bricoded.com">BriCoded</a>
          </span>
        </p>
        <p className={styles.covers}>Album covers and previews provided courtesy of iTunes.</p>
      </footer>
      <BackToTop />
      <CountMe />
    </>
  )
}
