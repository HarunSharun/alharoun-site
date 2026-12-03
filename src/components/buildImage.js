// "Share your build" picture for the Build page: 1080 x 1350 (portrait, for stories and posts).
// Dark background like the site, the configured car big at the top, the chosen options with prices in
// a gold list, the grand total, and the Al Haroun name, web address and the two small notices.
import { BASE_PRICE, MODEL } from '../data/g63-options.js'
import { priceText } from '../configurator.js'
import { formatNgn, SITE_ADDRESS } from '../config.js'

export const IMAGE_WIDTH = 1080
export const IMAGE_HEIGHT = 1350
// The car picture is rendered at this shape (wide), 1.5x for smooth edges.
export const CAR_SHOT = { width: 1620, height: 720 }

const W = IMAGE_WIDTH
const H = IMAGE_HEIGHT
const PAD = 72
const GOLD = '#c9a24b'
const GOLD_SOFT = 'rgba(201, 162, 75, 0.45)'
const WHITE = '#ffffff'
const MUTED = 'rgba(255, 255, 255, 0.62)'
const SERIF = "'Cormorant Garamond', Georgia, serif"
const SANS = "'Inter', system-ui, sans-serif"

const loadImage = (src) =>
  new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })

// Text with letter spacing, drawn one character at a time (works in every browser).
function spaced(ctx, text, x, y, spacing, align = 'left') {
  const widths = [...text].map((ch) => ctx.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1)
  let cx = align === 'right' ? x - total : align === 'center' ? x - total / 2 : x
  const prev = ctx.textAlign
  ctx.textAlign = 'left'
  ;[...text].forEach((ch, i) => {
    ctx.fillText(ch, cx, y)
    cx += widths[i] + spacing
  })
  ctx.textAlign = prev
  return total
}

// Shortens text with "…" to fit a width.
function fit(ctx, text, maxWidth) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let t = text
  while (t.length > 1 && ctx.measureText(t + '…').width > maxWidth) t = t.slice(0, -1)
  return t.trimEnd() + '…'
}

// The visible part of the car in its picture (non-transparent pixels), to place the ground shadow.
function carExtent(img) {
  const c = document.createElement('canvas')
  const scale = 0.25
  c.width = Math.round(img.width * scale)
  c.height = Math.round(img.height * scale)
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(img, 0, 0, c.width, c.height)
  const { data } = ctx.getImageData(0, 0, c.width, c.height)
  let minX = c.width, maxX = 0, maxY = 0
  for (let y = 0; y < c.height; y++)
    for (let x = 0; x < c.width; x++)
      if (data[(y * c.width + x) * 4 + 3] > 40) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y > maxY) maxY = y
      }
  if (maxX <= minX) return null
  return { left: minX / c.width, right: maxX / c.width, bottom: maxY / c.height }
}

/**
 * items: the chosen options (selectedOptions), total: the page's total in USD (base + options),
 * carUrl: the car picture from CarModel3D's captureRef (or null). Returns a JPEG Blob.
 */
export async function makeBuildImage({ items, total, carUrl }) {
  // The site's fonts are already on the page; make sure they're ready before drawing with them.
  await Promise.all(
    ['500 64px "Cormorant Garamond"', '400 24px "Inter"', '600 24px "Inter"'].map((f) =>
      document.fonts?.load(f).catch(() => null)
    )
  )

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.textBaseline = 'alphabetic'

  // Background: near-black with a soft warm glow behind the car and a thin gold frame.
  const bg = ctx.createLinearGradient(0, 0, 0, H)
  bg.addColorStop(0, '#121212')
  bg.addColorStop(0.55, '#070707')
  bg.addColorStop(1, '#000000')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  const glow = ctx.createRadialGradient(W / 2, 430, 40, W / 2, 430, 560)
  glow.addColorStop(0, 'rgba(201, 162, 75, 0.16)')
  glow.addColorStop(1, 'rgba(201, 162, 75, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(201, 162, 75, 0.35)'
  ctx.lineWidth = 2
  ctx.strokeRect(28, 28, W - 56, H - 56)

  // Header: the name, and what this is.
  ctx.fillStyle = WHITE
  ctx.font = `500 40px ${SERIF}`
  spaced(ctx, 'AL HAROUN', PAD, 112, 9)
  ctx.fillStyle = GOLD
  ctx.font = `500 19px ${SANS}`
  spaced(ctx, 'MY BUILD', W - PAD, 108, 5, 'right')
  ctx.fillStyle = WHITE
  ctx.font = `500 70px ${SERIF}`
  ctx.fillText(MODEL.name, PAD, 196)

  // The list: base price first, then every chosen option with its price. Rows shrink a little if the
  // build is long, so everything always fits; the car keeps whatever height is left.
  const rows = [
    { cat: 'Car', name: BASE_PRICE.name.replace('Mercedes-AMG ', ''), price: formatNgn(BASE_PRICE.priceUsd) },
    ...items.map((o) => ({ cat: o.group.category.label, name: o.name, price: priceText(o.priceUsd) })),
  ]
  const footerTop = H - 176
  const totalBlock = 104
  const carTop = 214
  const minCar = 420
  let rowH = 42
  const listSpace = () => footerTop - 24 - totalBlock - (carTop + minCar) - 24
  if (rows.length * rowH > listSpace()) rowH = Math.max(26, Math.floor(listSpace() / rows.length))
  const listH = rows.length * rowH
  const listTop = footerTop - 24 - totalBlock - listH
  const carH = listTop - 24 - carTop

  // The car, with a soft shadow under its tyres.
  if (carUrl) {
    try {
      const car = await loadImage(carUrl)
      const scale = Math.min(W / car.width, carH / car.height)
      const dw = car.width * scale
      const dh = car.height * scale
      const dx = (W - dw) / 2
      const dy = carTop + (carH - dh) / 2
      const ext = carExtent(car)
      if (ext) {
        const cx = dx + ((ext.left + ext.right) / 2) * dw
        const cy = dy + ext.bottom * dh - 6
        const rx = ((ext.right - ext.left) * dw) / 2
        ctx.save()
        ctx.translate(cx, cy)
        ctx.scale(1, 0.09)
        const sh = ctx.createRadialGradient(0, 0, 0, 0, 0, rx)
        sh.addColorStop(0, 'rgba(0, 0, 0, 0.75)')
        sh.addColorStop(1, 'rgba(0, 0, 0, 0)')
        ctx.fillStyle = sh
        ctx.beginPath()
        ctx.arc(0, 0, rx, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
      ctx.drawImage(car, dx, dy, dw, dh)
    } catch {
      // no car picture: the list and total still make a complete image
    }
  }

  // Divider, then the rows: category (gold, small caps) | option | price (gold, right).
  ctx.fillStyle = GOLD_SOFT
  ctx.fillRect(PAD, listTop - 14, W - PAD * 2, 1)
  const nameSize = Math.round(rowH * 0.56)
  const catX = PAD
  const nameX = PAD + 236
  const priceRight = W - PAD
  let lastCat = null
  rows.forEach((r, i) => {
    const y = listTop + i * rowH + rowH * 0.68
    if (r.cat !== lastCat) {
      ctx.fillStyle = GOLD
      ctx.font = `600 ${Math.round(nameSize * 0.68)}px ${SANS}`
      spaced(ctx, fit(ctx, r.cat.toUpperCase(), 210), catX, y, 2.5)
      lastCat = r.cat
    }
    ctx.font = `600 ${nameSize}px ${SANS}`
    const priceW = ctx.measureText(r.price).width
    ctx.fillStyle = r.price === 'Included' ? MUTED : GOLD
    ctx.textAlign = 'right'
    ctx.fillText(r.price, priceRight, y)
    ctx.textAlign = 'left'
    ctx.fillStyle = WHITE
    ctx.font = `400 ${nameSize}px ${SANS}`
    ctx.fillText(fit(ctx, r.name, priceRight - priceW - 28 - nameX), nameX, y)
  })

  // Grand total (the same total as the page: base price plus options).
  const totalTop = footerTop - 24 - totalBlock
  ctx.fillStyle = GOLD_SOFT
  ctx.fillRect(PAD, totalTop + 14, W - PAD * 2, 1)
  ctx.fillStyle = GOLD
  ctx.font = `600 22px ${SANS}`
  spaced(ctx, 'TOTAL', PAD, totalTop + 82, 5)
  ctx.font = `500 64px ${SERIF}`
  ctx.textAlign = 'right'
  ctx.fillText(formatNgn(total), W - PAD, totalTop + 88)
  ctx.textAlign = 'left'

  // Footer: the two notices and the web address.
  ctx.fillStyle = 'rgba(201, 162, 75, 0.25)'
  ctx.fillRect(PAD, footerTop, W - PAD * 2, 1)
  ctx.textAlign = 'center'
  ctx.fillStyle = MUTED
  ctx.font = `400 21px ${SANS}`
  ctx.fillText('For entertainment only. Prices are estimates.', W / 2, footerTop + 46)
  ctx.font = `400 18px ${SANS}`
  ctx.fillText(
    fit(ctx, 'Al Haroun is an independent reseller and is not affiliated with Mercedes-Benz AG.', W - PAD * 2),
    W / 2,
    footerTop + 80
  )
  ctx.fillStyle = GOLD
  ctx.font = `600 22px ${SANS}`
  spaced(ctx, SITE_ADDRESS.toUpperCase(), W / 2, footerTop + 124, 3, 'center')
  ctx.textAlign = 'left'

  return new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.92))
}
