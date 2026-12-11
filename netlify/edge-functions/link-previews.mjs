// Link previews (the picture, title and line of text WhatsApp, X, Facebook etc. show for a
// shared link). Social apps don't run the site's JavaScript, so the page they download has to
// carry the right tags already. This runs on Netlify in front of two kinds of address:
//
//   /cars/AH-0123  the car's name, year and price, a short description and a picture made from
//                  its first photo (netlify/functions/car-preview-image.mjs).
//   /guess         a fixed game preview that never gives away the day's answer.
//
// Everyone, people and apps alike, gets the normal working page; only the tags in its <head>
// change. If anything is missing or Supabase can't be reached, the normal site preview is used.
// The Build page is left alone: it keeps the site's G-Wagon preview.
import { findCar, firstPhoto, carImagePath, DEFAULT_IMAGE } from '../lib/car-preview.mjs'

export const config = {
  path: ['/cars/*', '/guess', '/guess/'],
  // The site's own photos also live under /cars/ (e.g. /cars/band-1.jpg): never touch those.
  excludedPath: ['/cars/*.jpg', '/cars/*.jpeg', '/cars/*.png', '/cars/*.webp', '/cars/*.avif', '/cars/*.gif'],
}

// The Guess the Mercedes preview picture. Add it as public/guess/share-preview.jpg (1200 x 630).
// Until it exists, the normal site preview picture is used.
const GUESS_IMAGE = '/guess/share-preview.jpg'

const SITE_NAME = 'Al Haroun'

const escape = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const clip = (s, max) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim()
  return t.length <= max ? t : `${t.slice(0, max - 1).replace(/[\s,.;:–-]+\S*$/, '')}…`
}

const has = (v) => v != null && String(v).trim() !== ''

function carTags(car, origin) {
  const price = Number(car.price_naira)
  const title = [car.name.trim(), has(car.year) && String(car.year), price > 0 && `₦${price.toLocaleString('en-NG')}`]
    .filter(Boolean)
    .join(' · ')
  const km = Number(car.mileage_km)
  const facts = [km > 0 && `${km.toLocaleString('en-NG')} km`, has(car.condition) && clip(car.condition, 60)].filter(Boolean).join(' · ')
  // Lists written with bullets read better on one line as a comma list.
  const about = has(car.description)
    ? clip(car.description.replace(/\s*[•▪●◦·*]\s+/g, ', ').replace(/^[,\s]+/, ''), 110)
    : ''
  const description = clip(
    [facts && `${facts}.`, about, 'Duty-paid in Abuja. Enquire with Al Haroun on WhatsApp.'].filter(Boolean).join(' '),
    200,
  )
  const photo = firstPhoto(car, origin)
  return {
    title,
    description,
    image: photo ? carImagePath(car, photo) : DEFAULT_IMAGE,
    imageAlt: photo ? car.name.trim() : 'Al Haroun Mercedes-Benz',
    url: `/cars/${encodeURIComponent(car.ref || car.id)}`,
  }
}

const BROWSE_TAGS = {
  title: 'Browse Cars | Al Haroun',
  description: 'Ready-to-drive foreign used Mercedes-Benz and restoration picks sourced in Nigeria. Enquire on WhatsApp.',
  image: DEFAULT_IMAGE,
  imageAlt: 'Al Haroun Mercedes-Benz',
  url: '/inventory',
}

async function guessTags(origin) {
  let image = DEFAULT_IMAGE
  try {
    // A missing file would come back as the site's page (text/html), so check it is a picture.
    const res = await fetch(new URL(GUESS_IMAGE, origin), { method: 'HEAD', signal: AbortSignal.timeout(1500) })
    if (res.ok && (res.headers.get('content-type') ?? '').startsWith('image/')) image = GUESS_IMAGE
  } catch {
    // keep the default picture
  }
  return {
    title: 'Guess the Mercedes',
    description: 'A new Mercedes-Benz every day. Can you name it? Play today’s round and keep your streak going.',
    image,
    imageAlt: 'Guess the Mercedes, a daily game by Al Haroun',
    url: '/guess',
  }
}

// Swaps the page's preview tags for the given ones.
export function withPreviewTags(html, tags, origin) {
  const abs = (p) => new URL(p, origin).href
  const lines = [
    `<title>${escape(tags.title)}</title>`,
    `<meta name="description" content="${escape(tags.description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:site_name" content="${SITE_NAME}" />`,
    `<meta property="og:title" content="${escape(tags.title)}" />`,
    `<meta property="og:description" content="${escape(tags.description)}" />`,
    `<meta property="og:image" content="${escape(abs(tags.image))}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:image:alt" content="${escape(tags.imageAlt)}" />`,
    `<meta property="og:url" content="${escape(abs(tags.url))}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${escape(tags.title)}" />`,
    `<meta name="twitter:description" content="${escape(tags.description)}" />`,
    `<meta name="twitter:image" content="${escape(abs(tags.image))}" />`,
    `<meta name="twitter:image:alt" content="${escape(tags.imageAlt)}" />`,
  ]
  return html
    .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
    .replace(/<meta\s+(?:name|property)="(?:description|og:[\w:]+|twitter:[\w:]+)"[^>]*>\s*/gi, '')
    .replace(/<\/head>/i, `${lines.join('\n    ')}\n  </head>`)
}

export default async (request, context) => {
  const url = new URL(request.url)
  const parts = url.pathname.split('/').filter(Boolean)
  const isCar = parts[0] === 'cars'
  // Only /cars/<code> (one part, no file ending) and /guess. Anything else passes straight through.
  if (isCar && (parts.length !== 2 || parts[1].includes('.'))) return

  try {
    // Fetch the normal page and the preview details at the same time.
    const [page, tags] = await Promise.all([
      context.next(),
      isCar
        ? findCar(parts[1]).then((car) => (car ? carTags(car, url.origin) : BROWSE_TAGS))
        : guessTags(url.origin),
    ])
    if (!page.ok || !(page.headers.get('content-type') ?? '').includes('text/html')) return page

    const html = withPreviewTags(await page.text(), tags, url.origin)
    const headers = new Headers(page.headers)
    headers.delete('content-length')
    headers.delete('etag')
    return new Response(html, { status: page.status, headers })
  } catch (err) {
    console.error('[link-previews]', err)
    return // something went wrong: serve the normal page untouched
  }
}
