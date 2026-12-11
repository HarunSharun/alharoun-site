import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'
import { SITE_ADDRESS } from '../config.js'

// Cars added on the admin page (/admin), turned into the shape the Browse Cars page uses
// (the same fields as src/data/cars.js).

// A car goes under Restoration Picks when its condition or description mentions any of these.
// Everything else goes under Ready to Drive.
const RESTORATION_WORDS = /restor|accident|damage|salvage|repair|rebuil|project|needs work|wreck/i

export function categoryFor(row) {
  return RESTORATION_WORDS.test(`${row.condition ?? ''} ${row.description ?? ''}`) ? 'restoration' : 'ready'
}

function toCar(row) {
  return {
    id: `db-${row.id}`,
    category: categoryFor(row),
    model: row.name ?? '',
    year: row.year ?? null,
    mileage: row.mileage_km ?? null,
    price: row.price_naira ?? null,
    description: row.description ?? '',
    conditionNotes: row.condition ?? '',
    photos: Array.isArray(row.photos) ? row.photos.filter(Boolean) : [],
    status: row.status ?? 'available',
    featured: !!row.featured,
    ref: row.ref ?? null, // reference code like AH-0123 (made by the database)
  }
}

// Each car's own page, e.g. https://<the site's address>/cars/AH-0123. Uses the address the site
// is open on (like the Build and Guess share links), so on Netlify the link shows the car's
// own preview picture, name, year and price when shared.
export function carLink(ref) {
  if (!ref) return null
  const origin = typeof window !== 'undefined' ? window.location.origin : `https://${SITE_ADDRESS}`
  return `${origin}/cars/${encodeURIComponent(ref)}`
}

// Finds a car by its reference code. Ignores capitals and the dash, so ah0123 finds AH-0123.
const plainRef = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9]/g, '')
export function findByRef(cars, ref) {
  const want = plainRef(ref)
  return want ? cars.find((c) => c.ref && plainRef(c.ref) === want) ?? null : null
}

// The "Check availability" WhatsApp message. Any detail the car is missing is left out.
export function availabilityMessage(car) {
  const has = (v) => v != null && String(v).trim() !== ''
  return [
    "Hello, I'd like to check if this car is still available.",
    has(car.model) && `Car: ${car.model}`,
    has(car.year) && `Year: ${car.year}`,
    has(car.price) && `Price: ₦${Number(car.price).toLocaleString('en-NG')}`,
    has(car.ref) && `Reference: ${car.ref}`,
    has(car.ref) && `Link: ${carLink(car.ref)}`,
  ]
    .filter(Boolean)
    .join('\n')
}

// Loads the cars once. If Supabase is not set up or can't be reached, the page simply shows
// the cars from src/data/cars.js; the problem is only logged in the console.
export function useAdminCars() {
  const [state, setState] = useState({ cars: [], loading: !!supabase })

  useEffect(() => {
    if (!supabase) return
    let alive = true
    supabase
      .from('cars')
      .select('*')
      .order('created_at', { ascending: false })
      .then(({ data, error }) => {
        if (!alive) return
        if (error) console.warn('[inventory] could not load cars from Supabase', error)
        setState({ cars: (data ?? []).filter((r) => r.name).map(toCar), loading: false })
      })
    return () => {
      alive = false
    }
  }, [])

  return state
}
