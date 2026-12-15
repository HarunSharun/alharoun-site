import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useThree } from '@react-three/fiber'
import { useBuild } from '../store.js'
import { MODEL } from '../data/g63-options.js'
import { CONTROLLED_NODES, mergedLook } from '../configurator.js'

// The Builder's G-Wagon. Build page options only change this model.
export const BUILD_MODEL_URL = MODEL.url
// Every file of that same car (the original export too): build options apply to each.
export const BUILD_MODEL_URLS = [MODEL.url, MODEL.originalUrl].filter(Boolean)

// Object names as three.js stores them (it drops characters like '.', so 'Object_2108.001'
// becomes 'Object_2108001'). Material names are kept exactly as in Blender.
const objectName = (name) => THREE.PropertyBinding.sanitizeNodeName(name)

const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)

// Average colour of a texture (linear), measured once on a 16x16 copy.
function textureAverage(texture) {
  if (texture.userData.average) return texture.userData.average
  const average = new THREE.Color(1, 1, 1)
  try {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = 16
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.drawImage(texture.image, 0, 0, 16, 16)
    const px = ctx.getImageData(0, 0, 16, 16).data
    let r = 0, g = 0, b = 0
    for (let i = 0; i < px.length; i += 4) {
      r += toLinear(px[i] / 255)
      g += toLinear(px[i + 1] / 255)
      b += toLinear(px[i + 2] / 255)
    }
    const n = px.length / 4
    average.setRGB(r / n, g / n, b / n)
  } catch {
    // image not readable: fall back to a plain multiply
  }
  texture.userData.average = average
  return average
}

// Colour multiply. Untextured: the colour itself. Textured: a multiplier that brings the texture's
// average to the chosen colour, so even dark textures (black leather, dark rims) take the colour
// while keeping their detail.
export function applyTint(material, base, hex) {
  const target = new THREE.Color(hex)
  if (!base.map) {
    material.color.copy(target)
    return
  }
  const avg = textureAverage(base.map)
  // Capped at 64x: enough to bring the dark leather and interior textures up to white.
  const k = (t, a) => Math.min(t / Math.max(a, 0.004), 64)
  material.color.setRGB(k(target.r, avg.r), k(target.g, avg.g), k(target.b, avg.b))
}

// Applies the visitor's Build page choices to a loaded G-Wagon scene: shows/hides objects, swaps
// materials (seats, interior trim) and tints/refinishes materials (paint, trims, interior colour...).
// Used by the Builder (CarModel3D) and the home page showcase. Does nothing when `enabled` is false.
// Original materials are never edited: each object gets its own copy of any material an option
// changes, rebuilt from the original every time, so removing an option restores the car exactly.
export default function useBuildLook(scene, enabled) {
  const selected = useBuild((s) => s.selected)
  const look = useMemo(() => mergedLook(selected), [selected])
  // The Build page only draws when something changes, so ask for a frame after changing the car.
  const invalidate = useThree((s) => s.invalidate)

  // Every mesh with its original material, the materials by name (for swaps), which slot each
  // mesh belongs to, and the objects options can show or hide.
  const parts = useMemo(() => {
    const meshes = []
    const library = new Map()
    const slotOf = new Map()
    const nodes = new Map()
    if (!enabled) return { meshes, library, slotOf, nodes }
    const controlled = new Set(CONTROLLED_NODES.map(objectName))
    scene.traverse((obj) => {
      if (controlled.has(obj.name)) nodes.set(obj.name, [...(nodes.get(obj.name) ?? []), obj])
      if (!obj.isMesh || Array.isArray(obj.material)) return
      obj.userData.buildOriginal ??= obj.material
      meshes.push(obj)
      const m = obj.userData.buildOriginal
      if (!library.has(m.name)) library.set(m.name, m)
    })
    // Never-seen leftovers in the file: hidden for good (see MODEL.unusedObjects).
    for (const name of MODEL.unusedObjects ?? []) {
      const obj = scene.getObjectByName(objectName(name))
      if (obj) obj.visible = false
    }
    for (const [slot, names] of Object.entries(MODEL.slots)) {
      for (const name of names) {
        const obj = scene.getObjectByName(objectName(name))
        if (!obj) console.warn(`Build page: object "${name}" (slot ${slot}) not found in ${MODEL.url}`)
        obj?.traverse((o) => o.isMesh && slotOf.set(o, slot))
      }
    }
    return { meshes, library, slotOf, nodes }
  }, [scene, enabled])

  useEffect(() => {
    if (!enabled) return
    applyLook(parts, look)
    invalidate()
  }, [parts, look, enabled, invalidate])
}

// A MeshPhysicalMaterial with all of a standard material's settings (textures, colour, roughness...),
// so it can take a clear coat.
function toPhysical(base) {
  const m = new THREE.MeshPhysicalMaterial()
  THREE.MeshStandardMaterial.prototype.copy.call(m, base)
  m.defines = { STANDARD: '', PHYSICAL: '' } // copy() above reset these to the standard ones
  return m
}

// Puts the merged look on the scene's meshes and objects (see useBuildLook).
function applyLook(parts, look) {
  for (const mesh of parts.meshes) {
    const slot = parts.slotOf.get(mesh)
    const swapName = slot && look.swaps[slot]
    const base = (swapName && parts.library.get(swapName)) || mesh.userData.buildOriginal
    if (swapName && !parts.library.has(swapName)) console.warn(`Build page: material "${swapName}" not found`)
    const change = look.materials[base.name]
    if (!change) {
      mesh.material = base
      continue
    }
    // This object's own copy of the material, reset to the original, then changed.
    // A clear coat needs a "physical" material; plain ones get a separate physical copy for it.
    const copies = (mesh.userData.buildCopies ??= {})
    const physicalCopy = change.coat && !base.isMeshPhysicalMaterial
    const key = physicalCopy ? `${base.name}#coat` : base.name
    const m = (copies[key] ??= physicalCopy ? toPhysical(base) : base.clone())
    m.color.copy(base.color)
    m.roughness = base.roughness
    m.metalness = base.metalness
    if (m.isMeshPhysicalMaterial) {
      m.clearcoat = base.clearcoat ?? 0
      m.clearcoatRoughness = base.clearcoatRoughness ?? 0
    }
    if (change.tint) applyTint(m, base, change.tint)
    if (change.roughness != null) m.roughness = change.roughness
    if (change.metalness != null) m.metalness = change.metalness
    if (change.coat) {
      m.roughness *= change.coat.roughnessScale ?? 1
      m.clearcoat = change.coat.clearcoat ?? 0
      m.clearcoatRoughness = change.coat.clearcoatRoughness ?? 0
    }
    mesh.material = m
  }
  for (const [name, objs] of parts.nodes) {
    const option = Object.entries(look.nodes).find(([n]) => objectName(n) === name)
    const visible = option ? option[1] : !MODEL.hiddenByDefault.some((n) => objectName(n) === name)
    objs.forEach((o) => (o.visible = visible))
  }
}
