import { lazy, Suspense, useEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import Home from './pages/Home.jsx'
import Inventory from './pages/Inventory.jsx'
import SiteNav from './components/SiteNav.jsx'
import SiteFooter from './components/SiteFooter.jsx'

// The private admin page is only downloaded when someone opens /admin.
const Admin = lazy(() => import('./pages/Admin.jsx'))

// The Build and Guess pages carry the 3D software (three.js), so it is only downloaded when someone
// opens one of them, not with the rest of the site.
const Builder = lazy(() => import('./pages/Builder.jsx'))
const Guess = lazy(() => import('./pages/Guess.jsx'))

// Shown for the moment a page's code is downloading: an empty page as tall as the screen, so the
// footer doesn't jump up.
function PageLoading() {
  return <main className="page" style={{ minHeight: '100svh' }} aria-busy="true" />
}

// Browser tab title and search-engine description for each page.
const META = {
  '/': {
    title: 'Al Haroun | Mercedes-Benz, duty-paid in Abuja',
    description:
      'Duty-paid Mercedes-Benz, sourced and inspected for Abuja. Browse cars, build your dream Mercedes in 3D and buy through Al Haroun on WhatsApp.',
  },
  '/inventory': {
    title: 'Browse Cars | Al Haroun',
    description:
      'Ready-to-drive foreign used Mercedes-Benz and restoration picks sourced in Nigeria. Enquire on WhatsApp.',
  },
  '/build': {
    title: 'Build Your Mercedes | Al Haroun',
    description: 'Choose paint, wheels and parts on a 3D Mercedes-Benz, then send your build to Al Haroun.',
  },
  '/admin': {
    title: 'Admin | Al Haroun',
    description: 'Private admin page.',
  },
  '/guess': {
    title: 'Guess the Mercedes | Al Haroun',
    description: 'A new Mercedes-Benz every day. Guess the model and keep your streak going.',
  },
}

function usePageSetup() {
  const { pathname, hash, key } = useLocation()

  // Title + description.
  useEffect(() => {
    // A car's own link (/cars/AH-0123) is part of Browse Cars.
    const meta = META[pathname] ?? (pathname.startsWith('/cars/') ? META['/inventory'] : META['/'])
    document.title = meta.title
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description)
  }, [pathname])

  // New page: start at the top. Link to a section (/#contact): scroll to it.
  useEffect(() => {
    if (hash) {
      const el = document.getElementById(hash.slice(1))
      if (el) {
        el.scrollIntoView()
        return
      }
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [pathname, hash, key])
}

export default function App() {
  usePageSetup()
  return (
    <>
      <a className="skip-link" href="#main">Skip to content</a>
      <SiteNav />

      <div id="main">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/build"
            element={
              <Suspense fallback={<PageLoading />}>
                <Builder />
              </Suspense>
            }
          />
          <Route
            path="/guess"
            element={
              <Suspense fallback={<PageLoading />}>
                <Guess />
              </Suspense>
            }
          />
          <Route path="/inventory" element={<Inventory />} />
          <Route path="/cars/:ref" element={<Inventory />} />
          <Route
            path="/admin"
            element={
              <Suspense fallback={<main className="page" />}>
                <Admin />
              </Suspense>
            }
          />
        </Routes>
      </div>

      <SiteFooter />
    </>
  )
}
