import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { whatsappLink, CONTACT, telLink } from '../config.js'
import { MenuIcon, CloseIcon } from './Icons.jsx'
import { NAV_LINKS } from '../navLinks.js'
import { useTheme } from '../theme.js'
import ThemeToggle from './ThemeToggle.jsx'

const WA_MESSAGE = "Hi Al Haroun, I'd like to know more."

export default function SiteNav() {
  const { pathname, hash } = useLocation()
  const [scrolled, setScrolled] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [lastPath, setLastPath] = useState(pathname + hash)
  const [themeChoice, setThemeChoice] = useTheme()

  // Close the mobile menu whenever the page (or section) changes.
  if (lastPath !== pathname + hash) {
    setLastPath(pathname + hash)
    setMenuOpen(false)
  }

  // Transparent over the home hero, solid black once the page scrolls.
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // While the mobile menu is open: lock page scroll and let Escape close it.
  useEffect(() => {
    if (!menuOpen) return
    const root = document.documentElement
    const previous = root.style.overflow
    root.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && setMenuOpen(false)
    window.addEventListener('keydown', onKey)
    return () => {
      root.style.overflow = previous
      window.removeEventListener('keydown', onKey)
    }
  }, [menuOpen])

  const solid = scrolled || menuOpen || pathname !== '/'
  const isActive = (to) => (to.includes('#') ? pathname + hash === to : pathname === to && !hash)

  return (
    <header className={`site-nav ${solid ? 'is-solid' : ''}`}>
      <div className="container nav-inner">
        <Link to="/" className="logo" aria-label="Al Haroun, home">
          AL HAROUN
        </Link>

        <nav className="nav-links" aria-label="Main">
          {NAV_LINKS.map((l) => (
            <Link key={l.to} to={l.to} className={`nav-link ${isActive(l.to) ? 'is-active' : ''}`}>
              {l.label}
            </Link>
          ))}
        </nav>

        <ThemeToggle className="nav-theme" choice={themeChoice} onChange={setThemeChoice} />

        <a className="btn btn-sm nav-cta" href={whatsappLink(WA_MESSAGE)} target="_blank" rel="noopener noreferrer">
          WhatsApp
        </a>

        <button
          type="button"
          className="menu-toggle"
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          onClick={() => setMenuOpen((o) => !o)}
        >
          {menuOpen ? <CloseIcon width={24} height={24} /> : <MenuIcon width={24} height={24} />}
        </button>
      </div>

      <div id="mobile-menu" className={`mobile-menu ${menuOpen ? 'is-open' : ''}`} hidden={!menuOpen}>
        <nav className="container mobile-menu-inner" aria-label="Main">
          {NAV_LINKS.map((l, i) => (
            <Link
              key={l.to}
              to={l.to}
              className={`mobile-link ${isActive(l.to) ? 'is-active' : ''}`}
              style={{ '--i': i }}
              onClick={() => setMenuOpen(false)}
            >
              {l.label}
            </Link>
          ))}
          <div className="mobile-menu-foot">
            <ThemeToggle showLabels choice={themeChoice} onChange={setThemeChoice} />
            <a className="btn btn-block" href={whatsappLink(WA_MESSAGE)} target="_blank" rel="noopener noreferrer">
              Chat on WhatsApp
            </a>
            <a className="caption" href={telLink(CONTACT.phone)}>
              {CONTACT.phone}
            </a>
          </div>
        </nav>
      </div>
    </header>
  )
}
