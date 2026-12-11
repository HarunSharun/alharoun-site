// Builds a car's 1200 x 630 link-preview picture from its first photo.
//
// The photos are tall portrait shots with a lot of sky, so they are never just centre-cropped:
//   1. Find the band of the photo the car sits in (the sky and the smooth road in front have
//      almost no contrast, the car has a lot) and keep that band, full width, with some space
//      above and below so the roof and bumper are never cut.
//   2. Put that band, uncropped, in the middle of the picture, over a blurred and darkened
//      copy of the same photo.
//   3. Add the small Al Haroun plate in a corner.
// If the car can't be found clearly, the whole photo is used instead.
import sharp from 'sharp'
import { LOGO_PNG_BASE64, LOGO_WIDTH, LOGO_HEIGHT } from './og-logo.mjs'

export const OG_WIDTH = 1200
export const OG_HEIGHT = 630

const LOGO = Buffer.from(LOGO_PNG_BASE64, 'base64')
const SAMPLE_WIDTH = 64 // the photo is studied at this small size: fine grain and noise vanish

// Returns { top, bottom } as fractions of the photo's height.
export async function findCarBand(image) {
  const { data, info } = await image.clone().resize(SAMPLE_WIDTH).greyscale().raw().toBuffer({ resolveWithObject: true })
  const W = info.width
  const H = info.height
  const ch = info.channels
  const at = (x, y) => data[(Math.min(H - 1, Math.max(0, y)) * W + Math.min(W - 1, Math.max(0, x))) * ch]

  // Contrast (edge strength) of each row, across the middle 60%, where the car is.
  const rows = []
  for (let y = 0; y < H; y++) {
    let sum = 0
    for (let x = Math.round(W * 0.2); x < Math.round(W * 0.8); x++) {
      const gx = at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1)
      const gy = at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1) - at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1)
      sum += Math.hypot(gx, gy)
    }
    rows.push(sum / (W * 0.6))
  }
  const smooth = rows.map((_, y) => (rows[y - 1] ?? rows[y]) / 4 + rows[y] / 2 + (rows[y + 1] ?? rows[y]) / 4)
  const sorted = [...smooth].sort((a, b) => a - b)
  const peak = sorted[Math.floor(sorted.length * 0.95)]
  const quiet = sorted[Math.floor(sorted.length * 0.1)]
  const whole = { top: 0, bottom: 1, found: false }
  // A flat photo (no clear subject): use all of it.
  if (!(peak > 60 && peak > quiet * 4)) return whole

  const limit = Math.max(30, peak * 0.2)
  let top = smooth.findIndex((v) => v > limit)
  let bottom = H - 1 - [...smooth].reverse().findIndex((v) => v > limit)
  if (top < 0 || bottom <= top) return whole

  // Space around the car: more above (roof, mirrors) than below.
  const span = bottom - top + 1
  top = Math.max(0, top - Math.round(span * 0.1) - 1)
  bottom = Math.min(H - 1, bottom + Math.round(span * 0.06) + 1)
  // Too small to be the whole car, or nearly the whole photo anyway: use all of it.
  if ((bottom - top + 1) / H < 0.3 || (bottom - top + 1) / H > 0.92) return whole
  return { top: top / H, bottom: (bottom + 1) / H, found: true }
}

export async function makeCarPreview(photo) {
  const source = sharp(photo, { failOn: 'none', limitInputPixels: 80_000_000 }).rotate()
  const flat = await source.clone().toColourspace('srgb').removeAlpha().jpeg({ quality: 95 }).toBuffer()
  const { width, height } = await sharp(flat).metadata()
  if (!width || !height) throw new Error('unreadable photo')

  const band = await findCarBand(sharp(flat))
  const top = Math.round(band.top * height)
  const bandHeight = Math.max(1, Math.min(height - top, Math.round(band.bottom * height) - top))

  const front = await sharp(flat)
    .extract({ left: 0, top, width, height: bandHeight })
    .resize(OG_WIDTH, OG_HEIGHT, { fit: 'inside' })
    .toBuffer({ resolveWithObject: true })

  const back = await sharp(flat)
    .resize(300, 158, { fit: 'cover' })
    .blur(6)
    .modulate({ brightness: 0.38, saturation: 0.8 })
    .resize(OG_WIDTH, OG_HEIGHT)
    .toBuffer()

  // A soft shadow under the photo's edges, so it sits on the background rather than in it.
  const fw = front.info.width
  const fh = front.info.height
  const left = Math.round((OG_WIDTH - fw) / 2)
  const topEdge = Math.round((OG_HEIGHT - fh) / 2)
  const shadow = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${OG_WIDTH}" height="${OG_HEIGHT}">
      <defs><filter id="s" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="18"/></filter></defs>
      <rect x="${left}" y="${topEdge}" width="${fw}" height="${fh}" fill="#000" fill-opacity="0.7" filter="url(#s)"/>
    </svg>`,
  )

  return sharp(back)
    .composite([
      { input: shadow, left: 0, top: 0 },
      { input: front.data, left, top: topEdge },
      // Bottom-right, beside the photo. When the photo is too wide for that, top-right instead,
      // over the sky, so it never covers the car or the photo's own watermark at the bottom.
      {
        input: LOGO,
        left: OG_WIDTH - LOGO_WIDTH - 22,
        top: left >= LOGO_WIDTH + 30 ? OG_HEIGHT - LOGO_HEIGHT - 22 : 22,
      },
    ])
    .jpeg({ quality: 84, mozjpeg: true })
    .toBuffer()
}
