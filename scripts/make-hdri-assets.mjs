// Makes lighter versions of the Build page's sky photo (HDRI) for slow connections.
//
//   node scripts/make-hdri-assets.mjs
//
// Reads  public/hdri/hdri.hdr            the original 4K HDRI (~24 MB, never changed)
// Writes public/hdri/hdri-2k.hdr         2048x1024 HDRI for the lighting and reflections only
//        public/hdri/hdri-bg-4k.webp     the visible background: full 4K detail, already tone-mapped
//        public/hdri/hdri-bg-4k.jpg      the same as a JPG (for comparison / older browsers)
//        public/hdri/hdri-ultrahdr.jpg   4K Ultra HDR JPG (JPEG + gain map): one file that gives
//                                        both the HDR lighting and the sharp background
//
// The background pictures are tone-mapped exactly like the page draws the HDRI (three.js
// ACESFilmicToneMapping, exposure 1), so with toneMapped = false they look the same as the original.

import { readFile, writeFile, stat } from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { FloatType } from 'three'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { encodeJPEGMetadata } from '@monogrid/gainmap-js/libultrahdr'

const DIR = path.resolve(import.meta.dirname, '../public/hdri')
const SRC = path.join(DIR, 'hdri.hdr')
const EXPOSURE = 1 // renderer.toneMappingExposure on the Build page (three.js default)
const BG_QUALITY = { webp: 88, jpg: 88 }
const ULTRA_QUALITY = { sdr: 90, gainMap: 92 }

// --- read -------------------------------------------------------------------------------------
const file = await readFile(SRC)
const loader = new HDRLoader().setDataType(FloatType)
const hdr = loader.parse(file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength))
const { width: W, height: H } = hdr
const src = hdr.data // RGBA float, rows top to bottom
console.log(`hdri.hdr ${W}x${H}`)
let maxV = 0
for (let i = 0; i < src.length; i += 4) maxV = Math.max(maxV, src[i], src[i + 1], src[i + 2])
console.log(`brightest value ${maxV.toFixed(1)} (${Math.log2(maxV).toFixed(1)} stops above 1.0)`)

// --- 2K .hdr (lighting) --------------------------------------------------------------------------
function downsample2x(data, w, h) {
  const w2 = w >> 1
  const h2 = h >> 1
  const out = new Float32Array(w2 * h2 * 3)
  for (let y = 0; y < h2; y++) {
    for (let x = 0; x < w2; x++) {
      for (let c = 0; c < 3; c++) {
        const a = ((2 * y) * w + 2 * x) * 4 + c
        const b = ((2 * y + 1) * w + 2 * x) * 4 + c
        out[(y * w2 + x) * 3 + c] = (data[a] + data[a + 4] + data[b] + data[b + 4]) / 4
      }
    }
  }
  return { data: out, width: w2, height: h2 }
}

// Radiance .hdr writer with the usual run-length encoding.
function encodeRGBE(rgb, w, h) {
  const header = Buffer.from(`#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y ${h} +X ${w}\n`, 'latin1')
  const chunks = [header]
  const line = new Uint8Array(w * 4)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3
      const r = rgb[i], g = rgb[i + 1], b = rgb[i + 2]
      const v = Math.max(r, g, b)
      if (v < 1e-32) {
        line[x] = line[w + x] = line[2 * w + x] = line[3 * w + x] = 0
      } else {
        const e = Math.ceil(Math.log2(v) + 1e-9) // v = m * 2^e with m in [0.5, 1)
        const scale = 256 / 2 ** e
        line[x] = Math.min(255, Math.floor(r * scale))
        line[w + x] = Math.min(255, Math.floor(g * scale))
        line[2 * w + x] = Math.min(255, Math.floor(b * scale))
        line[3 * w + x] = e + 128
      }
    }
    const out = [2, 2, (w >> 8) & 0xff, w & 0xff]
    for (let c = 0; c < 4; c++) {
      const row = line.subarray(c * w, (c + 1) * w)
      let i = 0
      while (i < w) {
        let run = 1
        while (i + run < w && run < 127 && row[i + run] === row[i]) run++
        if (run >= 3) {
          out.push(128 + run, row[i])
          i += run
          continue
        }
        // literal stretch until the next run of 3+
        let start = i
        let n = 0
        while (i < w && n < 128) {
          if (i + 2 < w && row[i] === row[i + 1] && row[i] === row[i + 2]) break
          i++
          n++
        }
        out.push(n, ...row.subarray(start, start + n))
      }
    }
    chunks.push(Buffer.from(out))
  }
  return Buffer.concat(chunks)
}

const small = downsample2x(src, W, H)
await writeFile(path.join(DIR, 'hdri-2k.hdr'), encodeRGBE(small.data, small.width, small.height))

// --- tone-mapped background (what the page shows) -------------------------------------------------
// three.js ACESFilmicToneMapping (src/renderers/shaders/ShaderChunk/tonemapping_pars_fragment.glsl.js)
const rrt = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081)
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v)
function aces(r, g, b) {
  const k = EXPOSURE / 0.6
  r *= k; g *= k; b *= k
  const ir = 0.59719 * r + 0.35458 * g + 0.04823 * b
  const ig = 0.076 * r + 0.90834 * g + 0.01566 * b
  const ib = 0.0284 * r + 0.13383 * g + 0.83777 * b
  const tr = rrt(ir), tg = rrt(ig), tb = rrt(ib)
  return [
    clamp01(1.60475 * tr - 0.53108 * tg - 0.07367 * tb),
    clamp01(-0.10208 * tr + 1.10813 * tg - 0.00605 * tb),
    clamp01(-0.00327 * tr - 0.07276 * tg + 1.07602 * tb),
  ]
}
const toSrgb = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)
const fromSrgb = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

const bg = Buffer.alloc(W * H * 3)
for (let p = 0, q = 0; p < src.length; p += 4, q += 3) {
  const [r, g, b] = aces(src[p], src[p + 1], src[p + 2])
  bg[q] = Math.round(toSrgb(r) * 255)
  bg[q + 1] = Math.round(toSrgb(g) * 255)
  bg[q + 2] = Math.round(toSrgb(b) * 255)
}
const raw = { raw: { width: W, height: H, channels: 3 } }
await sharp(bg, raw).webp({ quality: BG_QUALITY.webp, effort: 6, smartSubsample: true }).toFile(path.join(DIR, 'hdri-bg-4k.webp'))
await sharp(bg, raw).jpeg({ quality: BG_QUALITY.jpg, mozjpeg: true, chromaSubsampling: '4:4:4' }).toFile(path.join(DIR, 'hdri-bg-4k.jpg'))

// --- Ultra HDR JPG ---------------------------------------------------------------------------------
// Base (SDR) picture: the HDRI clipped at 1.0, so wherever the scene is not brighter than that the
// gain map is exactly "no change" and JPEG noise there costs nothing. The gain map only lifts the
// bright parts (sun, bright sky, reflections) back to their real values.
// Decoder (gainmap-js, used by drei's useEnvironment): hdr = (sdr + offSdr) * 2^(mix(min, max, g^gamma)) - offHdr
const OFF = 1 / 64
const sdr = Buffer.alloc(W * H * 3)
for (let p = 0, q = 0; p < src.length; p += 4, q += 3) {
  for (let c = 0; c < 3; c++) sdr[q + c] = Math.round(toSrgb(clamp01(src[p + c])) * 255)
}
const sdrJpg = await sharp(sdr, raw).jpeg({ quality: ULTRA_QUALITY.sdr, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer()
// Measure the gain against the SDR as it will actually be decoded (after JPEG), so the gain map also
// corrects the JPEG's own error in the bright areas.
const sdrDecoded = await sharp(sdrJpg).raw().toBuffer()
const logGain = new Float32Array(W * H * 3)
const gMin = [Infinity, Infinity, Infinity]
const gMax = [-Infinity, -Infinity, -Infinity]
for (let p = 0, q = 0; p < src.length; p += 4, q += 3) {
  for (let c = 0; c < 3; c++) {
    const s = fromSrgb(sdrDecoded[q + c] / 255)
    const v = Math.log2((Math.max(0, src[p + c]) + OFF) / (s + OFF))
    logGain[q + c] = v
    if (v < gMin[c]) gMin[c] = v
    if (v > gMax[c]) gMax[c] = v
  }
}
// Most of the picture needs no gain: keep 0 inside the range so "no change" is stored exactly.
// One range for all three channels: the XMP copy of the metadata only stores one value.
const lo = Math.min(0, ...gMin)
const hi = Math.max(...gMax, lo + 0.01)
gMin.fill(lo)
gMax.fill(hi)
// Gamma 1: gainmap-js applies the stored gamma the other way round from the spec's encoder side, so
// anything but 1 comes out too bright or too dark.
const GAMMA = 1
const gainBytes = Buffer.alloc(W * H * 3)
for (let q = 0; q < logGain.length; q += 3) {
  for (let c = 0; c < 3; c++) {
    const t = (logGain[q + c] - gMin[c]) / (gMax[c] - gMin[c])
    gainBytes[q + c] = Math.round(clamp01(t) ** (1 / GAMMA) * 255)
  }
}
const gainJpg = await sharp(gainBytes, raw).jpeg({ quality: ULTRA_QUALITY.gainMap, mozjpeg: true, chromaSubsampling: '4:4:4' }).toBuffer()
const hdrCapacityMax = Math.max(...gMax)
const ultra = encodeJPEGMetadata({
  sdr: { data: new Uint8Array(sdrJpg), mimeType: 'image/jpeg', width: W, height: H },
  gainMap: { data: new Uint8Array(gainJpg), mimeType: 'image/jpeg', width: W, height: H },
  gamma: [GAMMA, GAMMA, GAMMA],
  offsetSdr: [OFF, OFF, OFF],
  offsetHdr: [OFF, OFF, OFF],
  gainMapMin: gMin,
  gainMapMax: gMax,
  hdrCapacityMin: 0,
  hdrCapacityMax,
  minContentBoost: 2 ** Math.min(...gMin),
  maxContentBoost: 2 ** hdrCapacityMax,
  version: '1.0',
})
await writeFile(path.join(DIR, 'hdri-ultrahdr.jpg'), ultra)

// How close the Ultra HDR file comes back to the original (decoded like the browser will).
{
  const s = await sharp(sdrJpg).raw().toBuffer()
  const g = await sharp(gainJpg).raw().toBuffer()
  let sumErr = 0
  let n = 0
  for (let p = 0, q = 0; p < src.length; p += 4 * 7, q += 3 * 7) {
    const orig = aces(src[p], src[p + 1], src[p + 2])
    const rec = [0, 1, 2].map((c) => {
      const t = (g[q + c] / 255) ** GAMMA
      const lb = gMin[c] * (1 - t) + gMax[c] * t
      return (fromSrgb(s[q + c] / 255) + OFF) * 2 ** lb - OFF
    })
    const back = aces(...rec)
    for (let c = 0; c < 3; c++) sumErr += Math.abs(toSrgb(back[c]) - toSrgb(orig[c])) * 255
    n += 3
  }
  console.log(`Ultra HDR check: average difference on screen ${(sumErr / n).toFixed(2)} of 255 levels`)
}

const mb = async (name) => `${name} ${((await stat(path.join(DIR, name))).size / 1024 / 1024).toFixed(2)} MB`
for (const name of ['hdri.hdr', 'hdri-2k.hdr', 'hdri-bg-4k.webp', 'hdri-bg-4k.jpg', 'hdri-ultrahdr.jpg']) console.log(await mb(name))
