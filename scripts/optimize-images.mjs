// Makes small WebP copies of the site's photos, plus the social preview image and app icon.
//
// Run it after adding photos:   npm run images
//
// For every .jpg / .jpeg / .png in public/cars and public/images it writes a .webp next to it
// (max 1600px wide, never enlarged). The site shows the .webp to browsers that support it and
// falls back to the original file otherwise. Commit the .webp files together with the originals.

import { readdir, stat, mkdir } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'

const ROOT = path.resolve(import.meta.dirname, '..', 'public')
const FOLDERS = ['cars', 'images']
const MAX_WIDTH = 1600
const QUALITY = 78

async function isNewer(src, out) {
  if (!existsSync(out)) return true
  return (await stat(src)).mtimeMs > (await stat(out)).mtimeMs
}

async function convertFolder(folder) {
  const dir = path.join(ROOT, folder)
  await mkdir(dir, { recursive: true })
  for (const name of await readdir(dir)) {
    if (!/\.(jpe?g|png)$/i.test(name)) continue
    const src = path.join(dir, name)
    const out = src.replace(/\.(jpe?g|png)$/i, '.webp')
    if (!(await isNewer(src, out))) continue
    const info = await sharp(src)
      .rotate() // respect phone camera orientation
      .resize({ width: MAX_WIDTH, withoutEnlargement: true })
      .webp({ quality: QUALITY })
      .toFile(out)
    const before = (await stat(src)).size
    console.log(`${folder}/${name} -> ${path.basename(out)}  ${kb(before)} -> ${kb(info.size)}`)
  }
}

const kb = (n) => `${Math.round(n / 1024)} KB`

// Social share preview (WhatsApp, X, Facebook expect a JPG around 1200x630).
async function makePreview() {
  const src = path.join(ROOT, 'preview.jpg.png')
  const out = path.join(ROOT, 'preview.jpg')
  if (!existsSync(src) || !(await isNewer(src, out))) return
  await sharp(src).resize(1200, 630, { fit: 'cover' }).flatten({ background: '#000' }).jpeg({ quality: 82 }).toFile(out)
  console.log('preview.jpg created')
}

// Home-screen icon for iPhones (they ignore SVG favicons).
async function makeAppleIcon() {
  const src = path.join(ROOT, 'favicon.svg')
  const out = path.join(ROOT, 'apple-touch-icon.png')
  if (!(await isNewer(src, out))) return
  await sharp(src, { density: 512 }).resize(180, 180).png().toFile(out)
  console.log('apple-touch-icon.png created')
}

try {
  for (const folder of FOLDERS) await convertFolder(folder)
  await makePreview()
  await makeAppleIcon()
  console.log('Images done.')
} catch (err) {
  console.error('Image optimisation failed:', err.message)
  process.exitCode = 1
}
