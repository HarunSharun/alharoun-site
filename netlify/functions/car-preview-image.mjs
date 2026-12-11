// The link-preview picture for one car: /og/cars/<photo fingerprint>/<AH-0123>.jpg
// (the address is written into the car page by netlify/edge-functions/link-previews.mjs).
//
// Each picture is made once and then kept by Netlify's cache, so previews load fast. The
// fingerprint changes when the car's first photo changes, so a new photo gets a new picture.
// Anything missing or broken (no car, no photo, photo can't be read) sends the normal site
// preview picture instead.
import { findCar, firstPhoto, photoVersion, DEFAULT_IMAGE } from '../lib/car-preview.mjs'
import { makeCarPreview } from '../lib/og-image.mjs'

export const config = { path: '/og/cars/:version/:file' }

const MAX_PHOTO_BYTES = 25 * 1024 * 1024

function defaultPicture(req) {
  return new Response(null, {
    status: 302,
    headers: {
      Location: new URL(DEFAULT_IMAGE, req.url).href,
      // Try again later rather than remembering the fallback for good.
      'Cache-Control': 'public, max-age=300',
    },
  })
}

export default async (req, context) => {
  const origin = new URL(req.url).origin
  const file = String(context.params?.file ?? '')
  if (!file.toLowerCase().endsWith('.jpg')) return defaultPicture(req)

  const car = await findCar(file.slice(0, -4), { timeoutMs: 6000 })
  const photoUrl = firstPhoto(car, origin)
  // An old address (the car's photo has changed since): send the default, not a wrong picture.
  if (!photoUrl || photoVersion(photoUrl) !== context.params?.version) return defaultPicture(req)

  try {
    const res = await fetch(photoUrl, { signal: AbortSignal.timeout(8000) })
    if (!res.ok) return defaultPicture(req)
    const photo = Buffer.from(await res.arrayBuffer())
    if (!photo.length || photo.length > MAX_PHOTO_BYTES) return defaultPicture(req)

    const jpeg = await makeCarPreview(photo)
    return new Response(jpeg, {
      headers: {
        'Content-Type': 'image/jpeg',
        'Cache-Control': 'public, max-age=86400',
        // Netlify keeps the picture for a year and shares it between all its servers, so it is
        // only made once per car photo.
        'Netlify-CDN-Cache-Control': 'public, durable, max-age=31536000, immutable',
      },
    })
  } catch (err) {
    console.error('[car-preview-image]', err)
    return defaultPicture(req)
  }
}
