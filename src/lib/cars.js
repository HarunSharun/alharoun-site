import { useEffect, useState } from 'react'
import { supabase } from './supabase.js'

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
  }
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
