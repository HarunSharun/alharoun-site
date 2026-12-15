import { useCallback, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabase.js'
import './Admin.css'

// Private admin page at /admin (not linked from the menu). Log in with an email and password
// made in Supabase (Authentication > Users). There is no sign-up here on purpose.

const BUCKET = 'car-photos'
const TABLE = 'cars'
const MAX_WIDTH = 1600 // photos are shrunk to this width before upload
const JPG_QUALITY = 0.8
const STATUSES = [
  { value: 'available', label: 'Available' },
  { value: 'reserved', label: 'Reserved' },
  { value: 'sold', label: 'Sold' },
]
const CONDITIONS = ['Foreign used', 'Nigerian used', 'Brand new', 'Needs restoration']

const naira = (n) => (n == null ? '' : '₦' + Number(n).toLocaleString('en-NG'))
const km = (n) => (n == null ? '' : Number(n).toLocaleString('en-NG') + ' km')
const digits = (text) => String(text ?? '').replace(/\D/g, '')
const toNumber = (text) => (digits(text) === '' ? null : Number(digits(text)))

// Turns Supabase / browser errors into plain words.
function plain(error) {
  const msg = String(error?.message ?? error ?? '')
  if (/failed to fetch|network|load failed/i.test(msg))
    return 'Could not reach the server. Check your internet connection and try again.'
  if (/invalid login credentials/i.test(msg)) return 'Wrong email or password.'
  if (/email not confirmed/i.test(msg)) return 'This email has not been confirmed yet. Confirm it in Supabase first.'
  if (/row-level security|permission denied|not authorized|unauthorized/i.test(msg))
    return 'You do not have permission to do that. Check the access rules (policies) in Supabase.'
  if (/bucket not found/i.test(msg)) return `The "${BUCKET}" photo bucket was not found in Supabase.`
  if (/column .* does not exist|could not find the .* column/i.test(msg))
    return `The cars table is missing a column. Details: ${msg}`
  if (/jwt expired|session/i.test(msg)) return 'Your login has expired. Please log out and log in again.'
  return msg ? `Something went wrong: ${msg}` : 'Something went wrong. Please try again.'
}

// ---- Photos -------------------------------------------------------------------------------------

async function decode(file) {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    // Older browsers: fall back to an <img>.
    const url = URL.createObjectURL(file)
    try {
      const img = new Image()
      img.src = url
      await img.decode()
      return img
    } finally {
      URL.revokeObjectURL(url)
    }
  }
}

// Writes "Al Haroun" in the bottom right corner: white, soft shadow, slightly see-through,
// text height about 4% of the photo's width.
async function drawWatermark(ctx, width, height) {
  const size = Math.max(12, Math.round(width * 0.04))
  const font = `600 ${size}px "Cormorant Garamond", Georgia, serif`
  try {
    await document.fonts?.load(font, 'Al Haroun') // use the site's font if it can be loaded
  } catch {
    // Falls back to Georgia / serif.
  }
  const margin = Math.round(size * 0.6)
  ctx.save()
  ctx.font = font
  ctx.textAlign = 'right'
  ctx.textBaseline = 'bottom'
  ctx.globalAlpha = 0.7
  ctx.fillStyle = '#fff'
  ctx.shadowColor = 'rgba(0, 0, 0, 0.5)'
  ctx.shadowBlur = Math.round(size * 0.3)
  ctx.shadowOffsetY = Math.max(1, Math.round(size * 0.04))
  ctx.fillText('Al Haroun', width - margin, height - margin)
  ctx.restore()
}

// Shrinks a photo to at most MAX_WIDTH wide, adds the watermark and saves it as a JPG at about 80% quality.
async function shrinkPhoto(file) {
  let image
  try {
    image = await decode(file)
  } catch {
    throw new Error(`"${file.name}" could not be read. Try a JPG or PNG photo.`)
  }
  const scale = Math.min(1, MAX_WIDTH / image.width)
  const width = Math.round(image.width * scale)
  const height = Math.round(image.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff' // transparent PNGs get a white background instead of black
  ctx.fillRect(0, 0, width, height)
  ctx.drawImage(image, 0, 0, width, height)
  image.close?.()
  await drawWatermark(ctx, width, height)
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error(`"${file.name}" could not be converted.`))),
      'image/jpeg',
      JPG_QUALITY
    )
  )
}

// A unique id. crypto.randomUUID only exists on secure pages (https or localhost), so phones
// opening the site by its local network address (http://192.168…) get a fallback instead.
function uniqueId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID()
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}${Math.random().toString(36).slice(2)}`
}

const newPhotoPath = () => `${Date.now()}-${uniqueId()}.jpg`

async function uploadPhoto(blob) {
  const path = newPhotoPath()
  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(path, blob, { contentType: 'image/jpeg', cacheControl: '31536000' })
  if (error) throw error
  return supabase.storage.from(BUCKET).getPublicUrl(path).data.publicUrl
}

// Public link -> file path inside the bucket (null if the link is not from our bucket).
function pathFromUrl(url) {
  const marker = `/storage/v1/object/public/${BUCKET}/`
  const i = String(url).indexOf(marker)
  return i === -1 ? null : decodeURIComponent(url.slice(i + marker.length))
}

// Removes photo files that are no longer used. Failures are only logged: the car is already saved.
async function removePhotos(urls) {
  const paths = urls.map(pathFromUrl).filter(Boolean)
  if (!paths.length) return
  const { error } = await supabase.storage.from(BUCKET).remove(paths)
  if (error) console.warn('[admin] could not remove old photos', error)
}

// ---- Page ---------------------------------------------------------------------------------------

export default function Admin() {
  // Keep this page out of search engines.
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  return (
    <main className="page admin">
      {supabase ? <AdminGate /> : <NotConfigured />}
    </main>
  )
}

function NotConfigured() {
  return (
    <section className="admin-card admin-narrow">
      <p className="eyebrow">Admin</p>
      <h1 className="admin-title">Not connected yet</h1>
      <p className="muted">
        The Supabase URL and key are missing. Copy <code>.env.example</code> to <code>.env</code>, fill in
        both values, then restart the site (or add them in Netlify and redeploy).
      </p>
    </section>
  )
}

function AdminGate() {
  const [session, setSession] = useState(undefined) // undefined = still checking

  useEffect(() => {
    let alive = true
    supabase.auth.getSession().then(({ data }) => alive && setSession(data.session))
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => {
      alive = false
      data.subscription.unsubscribe()
    }
  }, [])

  if (session === undefined) return <p className="admin-status">Checking your login…</p>
  if (!session) return <LoginForm />
  return <Dashboard email={session.user?.email} />
}

function LoginForm() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) {
      setError(plain(error))
      setBusy(false)
    }
    // On success the page switches to the dashboard by itself.
  }

  return (
    <form className="admin-card admin-narrow" onSubmit={submit}>
      <p className="eyebrow">Admin</p>
      <h1 className="admin-title">Log in</h1>
      <label className="admin-field">
        <span>Email</span>
        <input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="admin-field">
        <span>Password</span>
        <input
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
      </label>
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      <button className="btn btn-block" type="submit" disabled={busy}>
        {busy ? 'Logging in…' : 'Log in'}
      </button>
    </form>
  )
}

function Dashboard({ email }) {
  const [cars, setCars] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [editing, setEditing] = useState(null) // the car being edited, or null to add a new one
  const formRef = useRef(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error } = await supabase.from(TABLE).select('*').order('created_at', { ascending: false })
    if (error) setError(`Could not load the cars. ${plain(error)}`)
    else setCars(data ?? [])
    setLoading(false)
  }, [])

  useEffect(() => {
    load()
  }, [load])

  function startEdit(car) {
    setEditing(car)
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  return (
    <>
      <header className="admin-head">
        <div>
          <p className="eyebrow">Admin</p>
          <h1 className="admin-title">Cars</h1>
          {email && <p className="muted admin-who">Logged in as {email}</p>}
        </div>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => supabase.auth.signOut()}>
          Log out
        </button>
      </header>

      <div ref={formRef} className="admin-anchor">
        <CarForm
          key={editing?.id ?? 'new'}
          car={editing}
          onSaved={() => {
            setEditing(null)
            load()
          }}
          onCancel={() => setEditing(null)}
        />
      </div>

      <CarList
        cars={cars}
        loading={loading}
        error={error}
        onReload={load}
        onEdit={startEdit}
        onChanged={(id, changes) => setCars((list) => list.map((c) => (c.id === id ? { ...c, ...changes } : c)))}
        onDeleted={(id) => {
          setCars((list) => list.filter((c) => c.id !== id))
          if (editing?.id === id) setEditing(null)
        }}
      />
    </>
  )
}

// ---- Add / edit form ----------------------------------------------------------------------------

const emptyForm = { name: '', year: '', mileage: '', price: '', condition: '', description: '' }

function CarForm({ car, onSaved, onCancel }) {
  const [form, setForm] = useState(() =>
    car
      ? {
          name: car.name ?? '',
          year: car.year ?? '',
          mileage: car.mileage_km ?? '',
          price: car.price_naira ?? '',
          condition: car.condition ?? '',
          description: car.description ?? '',
        }
      : emptyForm
  )
  const [kept, setKept] = useState(car?.photos ?? []) // photo links already saved
  const [added, setAdded] = useState([]) // new files: { file, preview }
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState('')
  const [error, setError] = useState('')
  const [done, setDone] = useState('')
  const fileInput = useRef(null)
  const previews = useRef([])

  // Free the photo previews when the form closes.
  useEffect(() => () => previews.current.forEach((u) => URL.revokeObjectURL(u)), [])

  const set = (field) => (e) => setForm((f) => ({ ...f, [field]: e.target.value }))

  function addFiles(e) {
    const files = [...(e.target.files ?? [])].filter((f) => f.type.startsWith('image/') || /\.(heic|heif)$/i.test(f.name))
    const items = files.map((file) => {
      const preview = URL.createObjectURL(file)
      previews.current.push(preview)
      return { file, preview }
    })
    setAdded((list) => [...list, ...items])
    e.target.value = ''
  }

  async function submit(e) {
    e.preventDefault()
    setError('')
    setDone('')
    const name = form.name.trim()
    if (!name) return setError('Please enter the car name.')
    const year = toNumber(form.year)
    const thisYear = new Date().getFullYear()
    if (year != null && (year < 1950 || year > thisYear + 1))
      return setError(`The year should be between 1950 and ${thisYear + 1}.`)

    setBusy(true)
    const uploaded = []
    try {
      for (let i = 0; i < added.length; i++) {
        setProgress(`Shrinking and uploading photo ${i + 1} of ${added.length}…`)
        uploaded.push(await uploadPhoto(await shrinkPhoto(added[i].file)))
      }
      setProgress('Saving the car…')
      const row = {
        name,
        year,
        mileage_km: toNumber(form.mileage),
        price_naira: toNumber(form.price),
        condition: form.condition.trim() || null,
        description: form.description.trim() || null,
        photos: [...kept, ...uploaded],
      }
      const { error } = car
        ? await supabase.from(TABLE).update(row).eq('id', car.id)
        : await supabase.from(TABLE).insert(row)
      if (error) throw error

      if (car) await removePhotos((car.photos ?? []).filter((u) => !kept.includes(u)))
      setProgress('')
      setBusy(false)
      if (!car) {
        setForm(emptyForm)
        setAdded([])
        setDone(`${name} was added.`)
      }
      onSaved()
    } catch (err) {
      console.warn('[admin] save failed', err)
      await removePhotos(uploaded) // don't leave unused photos behind
      setError(plain(err))
      setProgress('')
      setBusy(false)
    }
  }

  const photoCount = kept.length + added.length

  return (
    <form className="admin-card admin-form" onSubmit={submit}>
      <h2 className="admin-subtitle">{car ? `Edit: ${car.name}` : 'Add a car'}</h2>

      <div className="admin-grid">
        <label className="admin-field admin-wide">
          <span>Name</span>
          <input required value={form.name} onChange={set('name')} placeholder="e.g. Mercedes-AMG G 63" />
        </label>
        <label className="admin-field">
          <span>Year</span>
          <input inputMode="numeric" value={form.year} onChange={set('year')} placeholder="e.g. 2021" maxLength={4} />
        </label>
        <label className="admin-field">
          <span>Mileage (km)</span>
          <input inputMode="numeric" value={form.mileage} onChange={set('mileage')} placeholder="e.g. 42000" />
          {toNumber(form.mileage) != null && <small>{km(toNumber(form.mileage))}</small>}
        </label>
        <label className="admin-field">
          <span>Price (naira)</span>
          <input inputMode="numeric" value={form.price} onChange={set('price')} placeholder="e.g. 85000000" />
          {toNumber(form.price) != null && <small>{naira(toNumber(form.price))}</small>}
        </label>
        <label className="admin-field">
          <span>Condition</span>
          <input list="admin-conditions" value={form.condition} onChange={set('condition')} placeholder="e.g. Foreign used" />
          <datalist id="admin-conditions">
            {CONDITIONS.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </label>
        <label className="admin-field admin-wide">
          <span>Description</span>
          <textarea rows={4} value={form.description} onChange={set('description')} />
        </label>
      </div>

      <div className="admin-field">
        <span>Photos {photoCount > 0 && <em className="muted">({photoCount})</em>}</span>
        {photoCount > 0 && (
          <ul className="admin-thumbs">
            {kept.map((url) => (
              <li key={url}>
                <img src={url} alt="" />
                <button type="button" aria-label="Remove this photo" onClick={() => setKept((k) => k.filter((u) => u !== url))}>
                  ×
                </button>
              </li>
            ))}
            {added.map((item) => (
              <li key={item.preview} className="is-new">
                <img src={item.preview} alt="" />
                <button
                  type="button"
                  aria-label="Remove this photo"
                  onClick={() => setAdded((a) => a.filter((x) => x !== item))}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
        )}
        <input ref={fileInput} className="admin-file" type="file" accept="image/*" multiple onChange={addFiles} />
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => fileInput.current?.click()}>
          Choose photos
        </button>
        <small className="muted">Photos are made smaller before upload, so large phone photos are fine.</small>
      </div>

      {progress && <p className="admin-status" role="status">{progress}</p>}
      {error && (
        <p className="admin-error" role="alert">
          {error}
        </p>
      )}
      {done && !busy && <p className="admin-ok" role="status">{done}</p>}

      <div className="admin-actions">
        <button className="btn" type="submit" disabled={busy}>
          {busy ? 'Saving…' : car ? 'Save changes' : 'Add car'}
        </button>
        {car && (
          <button className="btn btn-ghost" type="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  )
}

// ---- List of cars -------------------------------------------------------------------------------

// Search: by reference code (AH-0123, ah0123 or just 0123) or by car name.
const squashText = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')

function CarList({ cars, loading, error, onReload, onEdit, onChanged, onDeleted }) {
  const [query, setQuery] = useState('')
  const q = squashText(query)
  const shown = q ? cars.filter((c) => squashText(c.ref).includes(q) || squashText(c.name).includes(q)) : cars

  return (
    <section className="admin-list" aria-labelledby="admin-list-title">
      <h2 className="admin-subtitle" id="admin-list-title">
        All cars {!loading && !error && <span className="muted">({cars.length})</span>}
      </h2>
      {!loading && !error && cars.length > 0 && (
        <label className="admin-field admin-search">
          <span>Search by reference code or name</span>
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. AH-0123"
            enterKeyHint="search"
          />
        </label>
      )}
      {q && !loading && !error && (
        <p className="muted admin-search-note" role="status">
          {shown.length === 0 ? `No car matches “${query}”.` : `${shown.length} of ${cars.length} cars match “${query}”.`}
        </p>
      )}
      {loading && <p className="admin-status">Loading cars…</p>}
      {!loading && error && (
        <div className="admin-error" role="alert">
          <p>{error}</p>
          <button className="btn btn-ghost btn-sm" type="button" onClick={onReload}>
            Try again
          </button>
        </div>
      )}
      {!loading && !error && cars.length === 0 && <p className="muted">No cars yet. Add your first one above.</p>}
      <ul className="admin-cars">
        {shown.map((car) => (
          <CarRow key={car.id} car={car} onEdit={onEdit} onChanged={onChanged} onDeleted={onDeleted} />
        ))}
      </ul>
    </section>
  )
}

function CarRow({ car, onEdit, onChanged, onDeleted }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const photo = car.photos?.[0]

  async function change(changes) {
    setBusy(true)
    setError('')
    const { error } = await supabase.from(TABLE).update(changes).eq('id', car.id)
    if (error) setError(plain(error))
    else onChanged(car.id, changes)
    setBusy(false)
  }

  async function remove() {
    if (!window.confirm(`Delete "${car.name}"? This removes the car and its photos and cannot be undone.`)) return
    setBusy(true)
    setError('')
    const { error } = await supabase.from(TABLE).delete().eq('id', car.id)
    if (error) {
      setError(plain(error))
      setBusy(false)
      return
    }
    await removePhotos(car.photos ?? [])
    onDeleted(car.id)
  }

  const status = car.status ?? 'available'
  const meta = [car.year, km(car.mileage_km), car.condition].filter(Boolean).join(' · ')

  return (
    <li className={`admin-car${busy ? ' is-busy' : ''}`}>
      <div className="admin-car-pic">
        {photo ? <img src={photo} alt="" loading="lazy" /> : <span>No photo</span>}
      </div>
      <div className="admin-car-body">
        <div className="admin-car-top">
          <strong>{car.name}</strong>
          {car.ref && <span className="admin-ref">{car.ref}</span>}
          <span className={`admin-badge is-${status}`}>{status}</span>
          {car.featured && <span className="admin-badge is-featured">Featured</span>}
        </div>
        {meta && <p className="muted admin-car-meta">{meta}</p>}
        {car.price_naira != null && <p className="admin-car-price">{naira(car.price_naira)}</p>}

        <div className="admin-seg" role="group" aria-label={`Status of ${car.name}`}>
          {STATUSES.map((s) => (
            <button
              key={s.value}
              type="button"
              aria-pressed={status === s.value}
              disabled={busy || status === s.value}
              onClick={() => change({ status: s.value })}
            >
              {s.label}
            </button>
          ))}
        </div>

        <div className="admin-car-actions">
          <label className="admin-check">
            <input type="checkbox" checked={!!car.featured} disabled={busy} onChange={() => change({ featured: !car.featured })} />
            <span>Featured</span>
          </label>
          <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => onEdit(car)}>
            Edit
          </button>
          <button className="btn btn-ghost btn-sm admin-delete" type="button" disabled={busy} onClick={remove}>
            Delete
          </button>
        </div>
        {error && (
          <p className="admin-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </li>
  )
}
