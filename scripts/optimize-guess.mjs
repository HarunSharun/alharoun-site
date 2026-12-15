// Makes smaller copies of the Guess the Mercedes cars (same look; compare before/after renders).
//
//   node scripts/optimize-guess.mjs [q1 q2 ...]      (default: every .glb in models-src/guess)
//
// Reads  models-src/guess/qN.glb      (the originals, never changed, not served to visitors)
// Writes public/guess/models/qN.glb   (what the Guess page loads)
//
// What it does (like scripts/optimize-g63.mjs):
//  1. Drops texture-coordinate sets no material reads.
//  2. Removes duplicate geometry and textures, and anything left unused.
//  3. Shrinks textures of one flat colour to 4 x 4 (they look identical; saves graphics memory).
//     Re-encodes other PNG/JPEG textures as WebP (normal maps at higher quality), at most 1024 px a
//     side (MAX_SIZE). Textures that are already WebP and no bigger than that are kept as they are
//     (re-encoding would only lose detail), and a texture is only replaced when the WebP is clearly
//     smaller (or had to be made smaller).
//  4. Compresses the geometry again with Draco (same settings as the G 63).
//
// Needs the dev dependencies @gltf-transform/*, draco3dgltf, meshoptimizer and sharp.

import { readdir, stat } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, draco, prune, weld } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'

// Use the same copy of sharp as @gltf-transform (two copies in one process break each other).
const nestedSharp = path.resolve(import.meta.dirname, '../node_modules/ndarray-pixels/package.json')
const sharp = createRequire(existsSync(nestedSharp) ? nestedSharp : import.meta.url)('sharp')

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC_DIR = path.join(ROOT, 'models-src/guess')
const OUT_DIR = path.join(ROOT, 'public/guess/models')

await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
})
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`
// Largest texture side kept, like the G 63 and the first Guess cars (1024 is plenty for a car this size
// on screen, and a 2048 texture takes four times the graphics memory).
const MAX_SIZE = 1024

const wanted = process.argv.slice(2)
const names = (await readdir(SRC_DIR)).filter((f) => f.endsWith('.glb') && (!wanted.length || wanted.includes(f.replace(/\.glb$/, ''))))

for (const name of names) {
  const src = path.join(SRC_DIR, name)
  const out = path.join(OUT_DIR, name)
  const doc = await io.read(src)
  const root = doc.getRoot()
  const graph = doc.getGraph()
  console.log(`\n${name}`)

  // 1. Unused UV sets. Keep TEXCOORD_0 always, and every set some material actually reads
  // (including textures inside extensions such as clearcoat or transmission).
  let maxTexCoord = 0
  const visit = (prop, seen) => {
    if (seen.has(prop)) return
    seen.add(prop)
    if (prop.propertyType === 'TextureInfo') maxTexCoord = Math.max(maxTexCoord, prop.getTexCoord())
    graph.listChildEdges(prop).forEach((edge) => visit(edge.getChild(), seen))
  }
  root.listMaterials().forEach((m) => visit(m, new Set()))
  let droppedUv = 0
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      for (const semantic of prim.listSemantics()) {
        const m = /^TEXCOORD_(\d+)$/.exec(semantic)
        if (m && Number(m[1]) > maxTexCoord) {
          prim.setAttribute(semantic, null)
          droppedUv++
        }
      }
    }
  }
  console.log(`  dropped ${droppedUv} unused UV sets (materials read up to TEXCOORD_${maxTexCoord})`)

  // 2. Duplicates and leftovers.
  await doc.transform(
    dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }),
    prune({ keepAttributes: true, keepLeaves: false, keepExtras: true })
  )

  // 3. Textures.
  const normalTextures = new Set()
  for (const mat of root.listMaterials()) {
    if (mat.getNormalTexture()) normalTextures.add(mat.getNormalTexture())
    const cc = mat.getExtension('KHR_materials_clearcoat')
    if (cc?.getClearcoatNormalTexture()) normalTextures.add(cc.getClearcoatNormalTexture())
  }
  let texBefore = 0
  let texAfter = 0
  let flatCount = 0
  for (const tex of root.listTextures()) {
    const image = tex.getImage()
    texBefore += image.byteLength
    // A texture of one flat colour (often 1024 x 1024) looks exactly the same at 4 x 4, and then takes
    // a few bytes of graphics memory instead of about 5 MB.
    try {
      const { channels } = await sharp(Buffer.from(image)).stats()
      const size = tex.getSize()
      if (size && size[0] * size[1] > 16 && channels.every((c) => c.min === c.max)) {
        const flat = await sharp(Buffer.from(image)).resize(4, 4, { fit: 'fill', kernel: 'nearest' }).png().toBuffer()
        tex.setImage(new Uint8Array(flat)).setMimeType('image/png')
        if (tex.getURI()) tex.setURI(tex.getURI().replace(/\.\w+$/, '.png'))
        flatCount++
        texAfter += flat.byteLength
        continue
      }
    } catch {
      // unreadable by sharp: handled (kept) below
    }
    const [w, h] = tex.getSize() ?? [0, 0]
    const tooBig = Math.max(w, h) > MAX_SIZE
    if (!tooBig && (tex.getMimeType() === 'image/webp' || image.byteLength < 8 * 1024)) {
      texAfter += image.byteLength
      continue
    }
    const quality = normalTextures.has(tex) ? 92 : 85
    let webp = null
    try {
      webp = await sharp(Buffer.from(image))
        .resize(MAX_SIZE, MAX_SIZE, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality, alphaQuality: 100, effort: 6, smartSubsample: true })
        .toBuffer()
    } catch (err) {
      console.warn(`  kept ${tex.getName()} as it was (${err.message})`)
    }
    if (webp && (tooBig || webp.byteLength < image.byteLength * 0.85)) {
      tex.setImage(new Uint8Array(webp)).setMimeType('image/webp')
      if (tex.getURI()) tex.setURI(tex.getURI().replace(/\.\w+$/, '.webp'))
    }
    texAfter += tex.getImage().byteLength
  }
  console.log(`  textures ${mb(texBefore)} -> ${mb(texAfter)} (${flatCount} one-colour textures made 4 x 4)`)

  // 4. Geometry. Draco can't compress one data array used for two attributes of the same part (dedup
  // above merges identical UV sets, e.g. TEXCOORD_1-3 copies of each other); it would be written
  // uncompressed and the file would grow. Give each attribute its own copy first.
  for (const mesh of root.listMeshes()) {
    for (const prim of mesh.listPrimitives()) {
      const seen = new Set()
      for (const semantic of prim.listSemantics()) {
        const accessor = prim.getAttribute(semantic)
        if (seen.has(accessor)) prim.setAttribute(semantic, accessor.clone())
        else seen.add(accessor)
      }
    }
  }
  await doc.transform(weld(), draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }))
  await io.write(out, doc)
  console.log(`  ${name}: ${mb((await stat(src)).size)} -> ${mb((await stat(out)).size)}`)
}
