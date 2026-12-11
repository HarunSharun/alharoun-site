// Shared by the link-preview edge function (netlify/edge-functions/link-previews.mjs) and the
// preview-picture function (netlify/functions/car-preview-image.mjs). Plain fetch only, so it
// runs in both.

// The site's normal preview picture (the G-Wagon), used whenever a car has no photo or data.
export const DEFAULT_IMAGE = '/preview.jpg?v=2'

// Bump this when the look of the car preview pictures changes, so every picture is made again.
export const IMAGE_STYLE = '1'

// The two Supabase settings the site already uses (set in Netlify > Site configuration >
// Environment variables). Only the public anon key: never the service_role key.
export function supabaseSettings() {
  const get = (k) => globalThis.Netlify?.env?.get?.(k) ?? globalThis.process?.env?.[k]
  const url = get('VITE_SUPABASE_URL')
  const key = get('VITE_SUPABASE_ANON_KEY')
  return url && key ? { url: url.replace(/\/+$/, ''), key } : null
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

// Turns the end of a car link into a database filter. Like the site itself it ignores capitals
// and the dash, so /cars/ah0123 finds AH-0123. A car's id works too (/cars/<id>).
export function carFilter(slug) {
  let s = ''
  try {
    s = decodeURIComponent(String(slug ?? '')).trim()
  } catch {
    return null
  }
  const ref = s.toLowerCase().replace(/[^a-z0-9]/g, '').match(/^ah(\d{1,9})$/)
  if (ref) return `ref=eq.AH-${ref[1].padStart(4, '0')}`
  const id = s.replace(/^db-/i, '')
  if (UUID.test(id)) return `id=eq.${id.toLowerCase()}`
  return null
}

// Looks up one car. Returns null when it can't be found or Supabase can't be reached in time.
export async function findCar(slug, { timeoutMs = 2500 } = {}) {
  const settings = supabaseSettings()
  const filter = carFilter(slug)
  if (!settings || !filter) return null
  try {
    const res = await fetch(
      `${settings.url}/rest/v1/cars?select=id,ref,name,year,price_naira,mileage_km,condition,description,photos&${filter}&limit=1`,
      {
        headers: { apikey: settings.key, Authorization: `Bearer ${settings.key}` },
        signal: AbortSignal.timeout(timeoutMs),
      },
    )
    if (!res.ok) return null
    const rows = await res.json()
    const row = Array.isArray(rows) ? rows[0] : null
    return row && row.name ? row : null
  } catch {
    return null
  }
}

// The car's first photo as a full address, or null.
export function firstPhoto(car, origin) {
  const photo = Array.isArray(car?.photos) ? car.photos.find((p) => typeof p === 'string' && p.trim()) : null
  if (!photo) return null
  try {
    const url = new URL(photo.trim(), origin)
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.href : null
  } catch {
    return null
  }
}

// Short fingerprint of the photo, put in the picture's address: a new first photo gets a new
// address, so the cached old picture is never shown for it.
export function photoVersion(photoUrl) {
  let h = 0x811c9dc5
  for (const ch of `${IMAGE_STYLE}|${photoUrl}`) {
    h ^= ch.codePointAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(36)
}

// Address of the car's preview picture, made by netlify/functions/car-preview-image.mjs.
export function carImagePath(car, photoUrl) {
  return `/og/cars/${photoVersion(photoUrl)}/${encodeURIComponent(car.ref || car.id)}.jpg`
}
