// Makes a smaller copy of the Build page's G 63 model for slow connections.
//
//   node scripts/optimize-g63.mjs [draco|meshopt]      (default: draco)
//
// Reads  public/models/g63.glb  (the original, never changed)
// Writes public/models/g63-opt.glb
//
// What it does:
//  1. Removes the never-seen leftovers listed in MODEL.unusedObjects (src/data/g63-options.js): an old
//     2 cm copy of the car (707 meshes, ~174k vertices) and two specks. The page already hides them.
//     Materials that only those leftovers used are removed too; the script stops if any of them is
//     named in g63-options.js (an option might swap to it).
//  2. Drops texture-coordinate sets no material reads (most meshes carry 5 UV sets, only the first
//     is used).
//  3. Re-encodes the textures as WebP (max 1024 px; normal maps at higher quality).
//  4. Compresses the geometry again: Draco (default) or Meshopt.
//
// Needs the dev dependencies @gltf-transform/*, draco3dgltf, meshoptimizer and sharp.

import { readFile, stat } from 'node:fs/promises'
import path from 'node:path'
import { NodeIO, PropertyType } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { dedup, draco, meshopt, prune, reorder, quantize, weld } from '@gltf-transform/functions'
import draco3d from 'draco3dgltf'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'

// @gltf-transform/functions brings its own copy of sharp; two copies in one process break each other
// ("colourspace: parameter space not set"), so use that same copy when it is there.
const nestedSharp = path.resolve(import.meta.dirname, '../node_modules/ndarray-pixels/package.json')
const sharp = createRequire(existsSync(nestedSharp) ? nestedSharp : import.meta.url)('sharp')

const ROOT = path.resolve(import.meta.dirname, '..')
const SRC = path.join(ROOT, 'public/models/g63.glb')
const OUT = path.join(ROOT, 'public/models/g63-opt.glb')
const METHOD = process.argv[2] ?? 'draco'
const UNUSED = ['Sketchfab_model', 'Object_647.001', 'Object_1612.001'] // = MODEL.unusedObjects

await MeshoptDecoder.ready
await MeshoptEncoder.ready
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({
  'draco3d.decoder': await draco3d.createDecoderModule(),
  'draco3d.encoder': await draco3d.createEncoderModule(),
  'meshopt.decoder': MeshoptDecoder,
  'meshopt.encoder': MeshoptEncoder,
})

const doc = await io.read(SRC)
const root = doc.getRoot()
const scene = root.listScenes()[0]
const optionsSource = await readFile(path.join(ROOT, 'src/data/g63-options.js'), 'utf8')
const materialsBefore = new Set(root.listMaterials().map((m) => m.getName()))

// 1. Leftovers.
for (const node of scene.listChildren()) {
  if (!UNUSED.includes(node.getName())) continue
  const all = []
  node.traverse((n) => all.push(n))
  all.reverse().forEach((n) => n.dispose())
}
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }))
const removed = [...materialsBefore].filter((name) => !root.listMaterials().some((m) => m.getName() === name))
const needed = removed.filter((name) => optionsSource.includes(`'${name}'`) || optionsSource.includes(`"${name}"`))
if (needed.length) throw new Error(`These materials are used by options but were removed: ${needed.join(', ')}`)
console.log(`removed ${removed.length} materials only used by the hidden leftovers`)

// 2. Unused UV sets: keep TEXCOORD_0 always (options can swap a textured material onto any mesh),
// and any set a material actually reads.
// Every TextureInfo under a material, including those inside extensions (clearcoat, transmission...).
let maxTexCoord = 0
const graph = doc.getGraph()
const visit = (prop, seen = new Set()) => {
  if (seen.has(prop)) return
  seen.add(prop)
  if (prop.propertyType === 'TextureInfo') maxTexCoord = Math.max(maxTexCoord, prop.getTexCoord())
  graph.listChildEdges(prop).forEach((edge) => visit(edge.getChild(), seen))
}
root.listMaterials().forEach((m) => visit(m))
console.log(`highest UV set read by a material: TEXCOORD_${maxTexCoord}`)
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
console.log(`dropped ${droppedUv} unused UV sets`)
await doc.transform(prune({ keepAttributes: true, keepLeaves: true, keepExtras: true }),
  // Not materials: options find them by name, so two identical ones must stay separate.
  dedup({ propertyTypes: [PropertyType.ACCESSOR, PropertyType.MESH, PropertyType.TEXTURE] }))

// 3. Textures: WebP, max 1024 px. Normal maps keep more detail (artefacts there show as bumps).
// Only replaces a texture when the new file is smaller; tiny ones are left alone.
const normalTextures = new Set()
for (const mat of root.listMaterials()) {
  if (mat.getNormalTexture()) normalTextures.add(mat.getNormalTexture())
  const cc = mat.getExtension('KHR_materials_clearcoat')
  if (cc?.getClearcoatNormalTexture()) normalTextures.add(cc.getClearcoatNormalTexture())
}
let texBefore = 0
let texAfter = 0
for (const tex of root.listTextures()) {
  const image = tex.getImage()
  texBefore += image.byteLength
  if (image.byteLength < 8 * 1024) {
    texAfter += image.byteLength
    continue
  }
  const quality = normalTextures.has(tex) ? 90 : 80
  let webp = null
  try {
    webp = await sharp(Buffer.from(image))
      .resize(1024, 1024, { fit: 'inside', withoutEnlargement: true })
      .webp({ quality, effort: 6 })
      .toBuffer()
  } catch (err) {
    console.warn(`  kept ${tex.getName()} as it was (${err.message})`)
  }
  if (webp && webp.byteLength < image.byteLength) {
    tex.setImage(new Uint8Array(webp)).setMimeType('image/webp')
    if (tex.getURI()) tex.setURI(tex.getURI().replace(/\.\w+$/, '.webp'))
  }
  texAfter += tex.getImage().byteLength
}
const mbt = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`
console.log(`textures ${mbt(texBefore)} -> ${mbt(texAfter)}`)
// 4. Geometry.
if (METHOD === 'meshopt') {
  await doc.transform(weld(), reorder({ encoder: MeshoptEncoder }), quantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }))
} else {
  await doc.transform(weld(), draco({ method: 'edgebreaker', quantizePosition: 14, quantizeNormal: 10, quantizeTexcoord: 12 }))
}
// Every material and object the page looks up by name must still be there.
const materialsAfter = new Set(root.listMaterials().map((m) => m.getName()))
const lost = [...materialsBefore].filter((n) => !materialsAfter.has(n) && !removed.includes(n))
if (lost.length) throw new Error(`Materials lost: ${lost.join(', ')}`)
await io.write(OUT, doc)

const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`
console.log(`g63.glb ${mb((await stat(SRC)).size)} -> g63-opt.glb ${mb((await stat(OUT)).size)} (${METHOD})`)
