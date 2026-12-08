import { useCallback, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import './PhotoViewer.css'

// Full-screen photo viewer for one car's photos (used on the Browse Cars page).
// Swipe, the arrow buttons or the keyboard arrows move between photos. The close button,
// a tap outside the photo, Escape or the phone's back button close it.
// While open, the page behind does not scroll.

const SWIPE_MIN = 50 // px a finger must travel sideways to count as a swipe

function ArrowIcon({ flip }) {
  return (
    <svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={flip ? 'm9 5 7 7-7 7' : 'm15 5-7 7 7 7'} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

export default function PhotoViewer({ photos, start = 0, name, onClose }) {
  const [index, setIndex] = useState(start)
  const count = photos.length
  const many = count > 1
  const dialogRef = useRef(null)
  const closeRef = useRef(null)
  const touch = useRef(null)
  const closeRequested = useRef(false)

  const go = useCallback((step) => setIndex((i) => (i + step + count) % count), [count])

  // Closing goes through the browser history, so the phone's back button and the close
  // button behave the same way: opening adds a history entry, closing removes it.
  const close = useCallback(() => {
    if (closeRequested.current) return
    closeRequested.current = true
    if (window.history.state?.photoViewer) window.history.back()
    else onClose()
  }, [onClose])

  useEffect(() => {
    if (!window.history.state?.photoViewer) {
      window.history.pushState({ ...window.history.state, photoViewer: true }, '')
    }
    const onPop = () => onClose()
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

  // Load the photos either side so moving between them is instant.
  useEffect(() => {
    if (!many) return
    for (const i of [index + 1, index - 1]) new Image().src = photos[(i + count) % count]
  }, [index, many, photos, count])

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault()
      close()
    } else if (many && e.key === 'ArrowRight') {
      e.preventDefault()
      go(1)
    } else if (many && e.key === 'ArrowLeft') {
      e.preventDefault()
      go(-1)
    } else if (e.key === 'Tab') {
      // Keep keyboard focus inside the viewer.
      const items = [...dialogRef.current.querySelectorAll('button')]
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

  const onTouchStart = (e) => {
    if (e.touches.length !== 1) {
      touch.current = null
      return
    }
    touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY }
  }
  const onTouchEnd = (e) => {
    const t = touch.current
    touch.current = null
    if (!t || !many) return
    const dx = e.changedTouches[0].clientX - t.x
    const dy = e.changedTouches[0].clientY - t.y
    if (Math.abs(dx) > SWIPE_MIN && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1)
  }

  // A tap on the dark area (not the photo or a button) closes the viewer.
  const onBackdropClick = (e) => {
    if (e.target === e.currentTarget) close()
  }

  return createPortal(
    <div
      ref={dialogRef}
      className="pv"
      role="dialog"
      aria-modal="true"
      aria-label={`Photos of the ${name}`}
      onKeyDown={onKeyDown}
      onTouchStart={onTouchStart}
      onTouchEnd={onTouchEnd}
    >
      <div className="pv-stage" onClick={onBackdropClick}>
        <img key={photos[index]} className="pv-img" src={photos[index]} alt={`${name}, photo ${index + 1} of ${count}`} />
      </div>

      {many && (
        <p className="pv-counter" aria-live="polite">
          {index + 1} of {count}
        </p>
      )}

      <button ref={closeRef} type="button" className="pv-btn pv-close" onClick={close} aria-label="Close photos">
        <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
          <path d="M6 6l12 12M18 6 6 18" strokeLinecap="round" />
        </svg>
      </button>

      {many && (
        <>
          <button type="button" className="pv-btn pv-arrow pv-prev" onClick={() => go(-1)} aria-label="Previous photo">
            <ArrowIcon />
          </button>
          <button type="button" className="pv-btn pv-arrow pv-next" onClick={() => go(1)} aria-label="Next photo">
            <ArrowIcon flip />
          </button>
        </>
      )}
    </div>,
    document.body
  )
}
