import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { whatsappLink } from '../config.js'
import { availabilityMessage } from '../lib/cars.js'
import Picture from './Picture.jsx'
import PhotoViewer from './PhotoViewer.jsx'
import './CarDetail.css'

// Full-screen details for one car (opened by tapping a car card on the Browse Cars page or the
// home page's Featured cars). Shows every photo, the facts and the full description, and a
// WhatsApp button. The close button, Escape or the phone's back button close it, and the page
// behind does not scroll while it is open. Anything a car is missing is simply left out.

const naira = (n) => '₦' + Number(n).toLocaleString('en-NG')
const km = (n) => Number(n).toLocaleString('en-NG') + ' km'
const has = (v) => v != null && String(v).trim() !== ''

export default function CarDetail({ car, onClose }) {
  const photos = (car.photos ?? []).filter(Boolean)
  const name = [car.year, car.model].filter(Boolean).join(' ') || 'this car'
  const sold = car.status === 'sold'
  const reserved = car.status === 'reserved'
  const [current, setCurrent] = useState(0) // photo in view, for the "2 of 6" counter
  const [viewing, setViewing] = useState(null) // photo open in the full-screen photo viewer
  const closeViewer = useCallback(() => setViewing(null), [])
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const closeRequested = useRef(false)

  // Closing goes through the browser history, so the phone's back button and the close
  // button behave the same way: opening adds a history entry, closing removes it.
  const close = useCallback(() => {
    if (closeRequested.current) return
    closeRequested.current = true
    if (window.history.state?.carDetail) window.history.back()
    else onClose()
  }, [onClose])

  useEffect(() => {
    if (!window.history.state?.carDetail) {
      window.history.pushState({ ...window.history.state, carDetail: true }, '')
    }
    // Going back from the photo viewer lands on this view's own entry: stay open then.
    const onPop = () => {
      if (!window.history.state?.carDetail) onClose()
    }
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [onClose])

  // Stop the page behind from scrolling, and put keyboard focus back where it was afterwards.
  useEffect(() => {
    const html = document.documentElement
    const before = { html: html.style.overflow, body: document.body.style.overflow }
    const focused = document.activeElement
    html.style.overflow = 'hidden'
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      html.style.overflow = before.html
      document.body.style.overflow = before.body
      focused?.focus?.({ preventScroll: true })
    }
  }, [])

  const onKeyDown = (e) => {
    // Keys pressed in the photo viewer (shown on top) are its own business.
    if (!dialogRef.current?.contains(e.target)) return
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (e.key === 'Tab') {
      // Keep keyboard focus inside the view.
      const items = [...dialogRef.current.querySelectorAll('button, a[href], [tabindex="0"]')]
      const first = items[0]
      const last = items[items.length - 1]
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault()
        last.focus()
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault()
        first.focus()
      }
    }
  }

  const onStripScroll = (e) => {
    const s = e.currentTarget
    setCurrent(Math.round(s.scrollLeft / (s.clientWidth || 1)))
  }
  const onStripKeys = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    setViewing(current)
  }

  const facts = [has(car.year) && String(car.year), has(car.mileage) && km(car.mileage)].filter(Boolean)
  const message = sold
    ? `Hi Al Haroun, I saw the ${name} is sold. Do you have a similar one?`
    : availabilityMessage(car)

  return createPortal(
    <div ref={dialogRef} className="cd" role="dialog" aria-modal="true" aria-label={name} onKeyDown={onKeyDown}>
      <div className="cd-bar">
        <button ref={closeRef} type="button" className="cd-close" onClick={close} aria-label="Close car details">
          <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      <div className="cd-scroll">
        <div className="cd-inner">
          {photos.length > 0 && (
            <div className="cd-photos">
              <div
                className="cd-strip"
                tabIndex={0}
                aria-label={`Photos of the ${name}. Press Enter to view full screen.`}
                onScroll={onStripScroll}
                onKeyDown={onStripKeys}
                onClick={(e) => {
                  const i = e.target.closest('[data-index]')?.dataset.index
                  if (i != null) setViewing(Number(i))
                }}
              >
                {photos.map((src, i) => (
                  <Picture key={i} src={src} alt={`${name}, photo ${i + 1} of ${photos.length}`} data-index={i} sizes="(max-width: 900px) 100vw, 900px" />
                ))}
              </div>
              {(sold || reserved) && <span className="cd-badge">{sold ? 'Sold' : 'Reserved'}</span>}
              {photos.length > 1 && (
                <span className="cd-count" aria-hidden="true">
                  {current + 1} of {photos.length}
                </span>
              )}
            </div>
          )}

          <div className="cd-body">
            {photos.length === 0 && (sold || reserved) && <span className="cd-badge cd-badge-inline">{sold ? 'Sold' : 'Reserved'}</span>}
            {has(car.model) && <h2 className="cd-name">{car.model}</h2>}
            {facts.length > 0 && <p className="cd-meta">{facts.join(' · ')}</p>}
            {has(car.ref) && <p className="cd-ref">Ref {car.ref}</p>}
            {has(car.price) && <p className="cd-price">{naira(car.price)}</p>}
            {has(car.conditionNotes) && <span className="cd-tag">{car.conditionNotes}</span>}
            {has(car.description) && <p className="cd-desc">{car.description}</p>}
            <a className="btn btn-block cd-btn" href={whatsappLink(message)} target="_blank" rel="noopener noreferrer">
              {sold ? 'Message about this car' : 'Check availability'}
            </a>
          </div>
        </div>
      </div>

      {viewing != null && <PhotoViewer photos={photos} start={viewing} name={name} onClose={closeViewer} />}
    </div>,
    document.body
  )
}
