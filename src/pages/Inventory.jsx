import { useSearchParams } from 'react-router-dom'
import { CARS, CATEGORIES } from '../data/cars.js'
import { whatsappLink } from '../config.js'
import Picture from '../components/Picture.jsx'
import { useAdminCars } from '../lib/cars.js'

const naira = (n) => (n == null ? 'Price on request' : '₦' + n.toLocaleString('en-NG'))
// 'Mercedes-AMG G 63' -> 'mercedesamgg63', so 'G63', 'g 63' and 'G 63' all match.
const squash = (text) => text.toLowerCase().replace(/[^a-z0-9]/g, '')
const km =(n) => (n == null ? 'Mileage on request' : n.toLocaleString('en-NG') + ' km')

function CarCard({ car }) {
  const name = [car.year, car.model].filter(Boolean).join(' ')
  const sold = car.status === 'sold'
  const reserved = car.status === 'reserved'
  const photos = car.photos ?? []

  return (
    <article className={`card card-media car-card inv-card ${sold ? 'is-sold' : ''}`}>
      <div className="inv-photos">
        {photos.length > 0 ? (
          <div className="inv-strip" tabIndex={0} aria-label={`Photos of the ${name}`}>
            {photos.map((src, i) => (
              <Picture
                key={src}
                src={src}
                alt={`${name}, photo ${i + 1} of ${photos.length}`}
              />
            ))}
          </div>
        ) : (
          <div className="photo photo-placeholder" role="img" aria-label="Photos coming soon">
            <span>Photos coming soon</span>
          </div>
        )}
        {sold && <span className="inv-badge">Sold</span>}
        {reserved && <span className="inv-badge">Reserved</span>}
        {photos.length > 1 && <span className="inv-count">{photos.length} photos · swipe</span>}
      </div>

      <div className="card-body">
        <strong>{car.model}</strong>
        <p className="muted inv-meta">
          {car.year ? `${car.year} · ` : ''}{km(car.mileage)}
        </p>
        <p className="price">{naira(car.price)}</p>
        {car.description && <p>{car.description}</p>}
        {car.conditionNotes && (
          <p className="muted inv-notes">
            <span>Condition:</span> {car.conditionNotes}
          </p>
        )}
        <a
          className={`btn btn-block ${sold ? 'btn-ghost' : ''}`}
          href={whatsappLink(
            sold
              ? `Hi Al Haroun, I saw the ${name} is sold. Do you have a similar one?`
              : `Hi Al Haroun, I'm interested in the ${name}.`
          )}
          target="_blank"
          rel="noopener noreferrer"
        >
          {sold ? 'Ask for a similar car' : 'Enquire on WhatsApp'}
        </a>
      </div>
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
  // Cars added on the admin page, plus any written into src/data/cars.js.
  const { cars: adminCars, loading } = useAdminCars()
  // Available cars first, then reserved, then sold.
  const order = { reserved: 1, sold: 2 }
  const cars = [...adminCars, ...CARS]
    .filter((c) => c.category === activeId && matchesModel(c))
    .sort((a, b) => (order[a.status] ?? 0) - (order[b.status] ?? 0))

  return (
    <main className="page">
      <p className="eyebrow">INVENTORY</p>
      <h1 className="display inv-title">Browse cars</h1>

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
            onClick={() => setParams(modelFilter ? { tab: c.id, model: modelFilter } : { tab: c.id }, { replace: true })}
          >
            {c.label}
          </button>
        ))}
      </div>

      <section id="inv-panel" role="tabpanel" aria-labelledby={`tab-${activeId}`}>
        <p className="muted inv-blurb">{active.blurb}</p>
        {modelFilter && (
          <p className="inv-filter">
            Showing <strong>{modelFilter}</strong> only.{' '}
            <button type="button" className="link-u inv-filter-clear" onClick={() => setParams({ tab: activeId }, { replace: true })}>
              Show all cars
            </button>
          </p>
        )}

        {loading && cars.length === 0 ? (
          <p className="muted">Loading cars…</p>
        ) : cars.length > 0 ? (
          <div className="card-grid">
            {cars.map((car) => (
              <CarCard key={car.id} car={car} />
            ))}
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
    </main>
  )
}
