import { Link } from 'react-router-dom'
import { whatsappLink, CONTACT, SOCIALS, telLink } from '../config.js'
import { InstagramIcon, TikTokIcon, XIcon } from './Icons.jsx'
import { NAV_LINKS } from '../navLinks.js'
import CreditsButton from './CreditsDialog.jsx'

const SOCIAL_ICONS = { instagram: InstagramIcon, tiktok: TikTokIcon, x: XIcon }
const YEAR = new Date().getFullYear()

export default function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container">
        <div className="footer-grid">
          <div className="footer-brand">
            <Link to="/" className="logo">AL HAROUN</Link>
            <p className="muted">
              Duty-paid Mercedes-Benz, sourced, inspected and delivered in Abuja. Build your dream car, play the daily
              game, and buy with confidence.
            </p>
          </div>

          <div>
            <p className="eyebrow">Explore</p>
            <ul className="footer-list">
              {NAV_LINKS.map((l) => (
                <li key={l.to}>
                  <Link className="link-u" to={l.to}>{l.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow">Contact</p>
            <ul className="footer-list">
              <li>
                <a className="link-u" href={telLink(CONTACT.phone)}>{CONTACT.phone}</a>
              </li>
              <li>
                <a
                  className="link-u"
                  href={whatsappLink("Hi Al Haroun, I'd like to know more.")}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  WhatsApp
                </a>
              </li>
              <li className="muted">{CONTACT.address || 'Abuja, Nigeria'}</li>
            </ul>
          </div>

          <div>
            <p className="eyebrow">Follow</p>
            <ul className="social-list">
              {SOCIALS.map((s) => {
                const Icon = SOCIAL_ICONS[s.id]
                return (
                  <li key={s.id}>
                    <a className="social-btn" href={s.url} target="_blank" rel="noreferrer" aria-label={s.label}>
                      <Icon />
                    </a>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <p>© {YEAR} Al Haroun. All rights reserved.</p>
          <p>Al Haroun is an independent reseller and is not affiliated with Mercedes-Benz AG.</p>
          <CreditsButton />
        </div>
      </div>
    </footer>
  )
}
