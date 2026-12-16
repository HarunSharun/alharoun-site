import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { CARS, CATEGORIES } from '../data/cars.js'
import { whatsappLink } from '../config.js'
import Picture from '../components/Picture.jsx'
import { availabilityMessage, findByRef, useAdminCars } from '../lib/cars.js'
import PhotoViewer from '../components/PhotoViewer.jsx'
import CarDetail from '../components/CarDetail.jsx'

const naira = (n) => (n == null ? 'Price on request' : '₦' + n.toLocaleString('en-NG'))
// 'Mercedes-AMG G 63' -> 'mercedesamgg63', so 'G63', 'g 63' and 'G 63' all match.
const squash = (text) => String(text ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
const km = (n) => (n == null ? 'Mileage on request' : n.toLocaleString('en-NG') + ' km')

// Search: every word typed must appear somewhere in the car's name, year, condition or description.
function matchesSearch(car, query) {
  const words = query.split(/\s+/).map(squash).filter(Boolean)
  if (!words.length) return true
  const text = squash([car.model, car.year, car.conditionNotes, car.description].join(' '))
  return words.every((w) => text.includes(w))
}

function SearchIcon(props) {
  return (
    <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" {...props}>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" strokeLinecap="round" />
    </svg>
  )
}

// The car's description, cut to two lines. When the text is longer than that, tapping it shows
// the full description, and tapping again shortens it.
function Description({ text }) {
  const ref = useRef(null)
  const [open, setOpen] = useState(false)
  const [cut, setCut] = useState(false) // true when the two-line version hides some text

  useLayoutEffect(() => {
    const el = ref.current
    if (!el || open) return
    const measure = () => setCut(el.scrollHeight > el.clientHeight + 1)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [open, text, cut])

  if (!cut && !open) return <p ref={ref} className="inv-desc">{text}</p>
  return (
    <button
      ref={ref}
      type="button"
      className={`inv-desc inv-desc-toggle${open ? ' is-open' : ''}`}
      aria-expanded={open}
      title={open ? 'Tap to show less' : 'Tap to read the full description'}
      onClick={() => setOpen((o) => !o)}
    >
      {text}
    </button>
  )
}

// Also used for the Featured cars on the home page.
export function CarCard({ car }) {
  const name = [car.year, car.model].filter(Boolean).join(' ')
  const sold = car.status === 'sold'
  const reserved = car.status === 'reserved'
  const photos = car.photos ?? []
  // Index of the photo open full screen, or null when the viewer is closed.
  const [viewing, setViewing] = useState(null)
  const closeViewer = useCallback(() => setViewing(null), [])
  // Whether the full-screen car details are open.
  const [details, setDetails] = useState(false)
  const closeDetails = useCallback(() => setDetails(false), [])

  // Tapping the card opens the details, except on the photos (they open the photo viewer) and
  // on its own buttons and links. Taps inside the viewers (drawn elsewhere on the page) are ignored.
  const openDetails = (e) => {
    if (!e.currentTarget.contains(e.target)) return
    if (e.target.closest('.inv-photos, a, button')) return
    setDetails(true)
  }

  // Tapping a photo opens it full screen. Enter or Space opens the one in view.
  const openTapped = (e) => {
    const i = e.target.closest('[data-index]')?.dataset.index
    if (i != null) setViewing(Number(i))
  }
  const openWithKeys = (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    const strip = e.currentTarget
    setViewing(Math.round(strip.scrollLeft / (strip.clientWidth || 1)))
  }

  return (
    <article className={`card card-media car-card inv-card ${sold ? 'is-sold' : ''}`} onClick={openDetails}>
      <div className="inv-photos">
        {photos.length > 0 ? (
          <div
            className="inv-strip"
            tabIndex={0}
            aria-label={`Photos of the ${name}. Press Enter to view full screen.`}
            onClick={openTapped}
            onKeyDown={openWithKeys}
          >
            {photos.map((src, i) => (
              <Picture key={src} src={src} alt={`${name}, photo ${i + 1} of ${photos.length}`} data-index={i} sizes="(max-width: 560px) 100vw, 420px" />
            ))}
          </div>
        ) : (
          <div className="photo photo-placeholder" role="img" aria-label="Photos coming soon">
            <span>Photos coming soon</span>
          </div>
        )}
        {sold && <span className="inv-badge">Sold</span>}
        {reserved && <span className="inv-badge">Reserved</span>}
        {photos.length > 1 && <span className="inv-count">{photos.length} photos</span>}
      </div>
      {viewing != null && <PhotoViewer photos={photos} start={viewing} name={name} onClose={closeViewer} />}

      <div className="inv-body">
        <h3 className="inv-name">
          <button type="button" className="inv-name-btn" aria-haspopup="dialog" onClick={() => setDetails(true)}>
            {car.model}
          </button>
        </h3>
        <p className="inv-meta">{[car.year, km(car.mileage)].filter(Boolean).join(' · ')}</p>
        {car.ref && <p className="inv-ref">Ref {car.ref}</p>}
        <p className="inv-price">{naira(car.price)}</p>
        {car.conditionNotes && <span className="inv-tag">{car.conditionNotes}</span>}
        {car.description && <Description text={car.description} />}
        <a
          className={`btn btn-sm btn-block inv-btn ${sold ? 'btn-ghost' : ''}`}
          href={whatsappLink(
            sold
              ? `Hi Al Haroun, I saw the ${name} is sold. Do you have a similar one?`
              : availabilityMessage(car)
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          {sold ? 'Ask for similar' : 'Check availability'}
        </a>
      </div>
      {details && <CarDetail car={car} onClose={closeDetails} />}
    </article>
  )
}

export default function Inventory() {
  const [params, setParams] = useSearchParams()
  // The open tab lives in the URL (?tab=restoration) so it can be shared and survives refresh.
  const activeId = CATEGORIES.some((c) => c.id === params.get('tab')) ? params.get('tab') : CATEGORIES[0].id
  const active = CATEGORIES.find((c) => c.id === activeId)
  // Optional model filter from the home page showcase (?model=G 63).
  const modelFilter = (params.get('model') ?? '').trim()
  const matchesModel = (c) => !modelFilter || squash(c.model).includes(squash(modelFilter))
  // Search box text (?q=...), kept in the URL like the tab.
  const query = params.get('q') ?? ''

  const update = (changes) => {
    const next = { tab: activeId, model: modelFilter, q: query, ...changes }
    setParams(Object.fromEntries(Object.entries(next).filter(([, v]) => v)), { replace: true })
  }

  // Cars added on the admin page, plus any written into src/data/cars.js.
  const { cars: adminCars, loading } = useAdminCars()
  const found = [...adminCars, ...CARS].filter((c) => matchesModel(c) && matchesSearch(c, query))
  const countIn = (id) => found.filter((c) => c.category === id).length

  // A car's own link (/cars/AH-0123) shows this page with that car's details open on top.
  // Closing them (close button, Escape or Back) leaves the plain Browse Cars page.
  const { ref } = useParams()
  const navigate = useNavigate()
  const linked = ref ? findByRef([...adminCars, ...CARS], ref) : null
  const closeLinked = useCallback(() => navigate('/inventory', { replace: true }), [navigate])
  // Available cars first, then reserved, then sold.
  const order = { reserved: 1, sold: 2 }
  const cars = found
    .filter((c) => c.category === activeId)
    .sort((a, b) => (order[a.status] ?? 0) - (order[b.status] ?? 0))
  const other = CATEGORIES.find((c) => c.id !== activeId && countIn(c.id) > 0)

  return (
    <main className="page">
      <p className="eyebrow">INVENTORY</p>
      <h1 className="display inv-title">Browse cars</h1>

      <form className="inv-search" role="search" onSubmit={(e) => e.preventDefault()}>
        <SearchIcon className="inv-search-icon" />
        <input
          type="search"
          value={query}
          onChange={(e) => update({ q: e.target.value })}
          placeholder="Search model, year or condition"
          aria-label="Search cars"
          enterKeyHint="search"
        />
        {query && (
          <button type="button" className="inv-search-clear" onClick={() => update({ q: '' })} aria-label="Clear search">
            ×
          </button>
        )}
      </form>

      <div className="row inv-tabs" role="tablist" aria-label="Car categories">
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            role="tab"
            id={`tab-${c.id}`}
            aria-selected={c.id === activeId}
            aria-controls="inv-panel"
            className={`chip ${c.id === activeId ? 'active' : ''}`}
            onClick={() => update({ tab: c.id })}
          >
            {c.label}
            {!loading && <span className="inv-tab-count"> ({countIn(c.id)})</span>}
          </button>
        ))}
      </div>

      <section id="inv-panel" role="tabpanel" aria-labelledby={`tab-${activeId}`}>
        {ref && !loading && !linked && (
          <p className="inv-filter" role="status">
            We couldn't find a car with the reference <strong>{ref}</strong>. It may have been sold and removed.
          </p>
        )}
        <p className="muted inv-blurb">{active.blurb}</p>
        {modelFilter && (
          <p className="inv-filter">
            Showing <strong>{modelFilter}</strong> only.{' '}
            <button type="button" className="link-u inv-filter-clear" onClick={() => update({ model: '' })}>
              Show all cars
            </button>
          </p>
        )}

        {loading && cars.length === 0 ? (
          <p className="muted">Loading cars…</p>
        ) : cars.length > 0 ? (
          <div className="inv-grid">
            {cars.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
          </div>
        ) : query ? (
          <div className="card inv-empty">
            <p className="eyebrow">NO MATCHES</p>
            <h2>No cars match “{query}” in {active.label}</h2>
            {other ? (
              <button type="button" className="btn" onClick={() => update({ tab: other.id })}>
                See {countIn(other.id)} in {other.label}
              </button>
            ) : (
              <p className="muted">Try another word, or tell us what you are looking for and we'll find it.</p>
            )}
            <button type="button" className="btn btn-ghost" onClick={() => update({ q: '' })}>
              Clear search
            </button>
          </div>
        ) : (
          <div className="card inv-empty">
            <p className="eyebrow">COMING SOON</p>
            <h2>{modelFilter ? `No ${modelFilter} in ${active.label} right now` : `New ${active.label} cars are on the way`}</h2>
            <p className="muted">
              Tell us the model, year and budget you have in mind and we'll find it for you.
            </p>
            <a
              className="btn"
              href={whatsappLink(
                modelFilter
                  ? `Hi Al Haroun, I'm looking for a ${modelFilter}.`
                  : `Hi Al Haroun, I'm looking for a car from your ${active.label}.`
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Message us on WhatsApp
            </a>
          </div>
        )}
      </section>
      {linked && <CarDetail key={linked.id} car={linked} onClose={closeLinked} />}
    </main>
  )
}
