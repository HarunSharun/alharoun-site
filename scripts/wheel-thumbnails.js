// Renders a thumbnail of each Build page wheel option from our own 3D model (see wheel-thumbnails.html).
// Each option's 3D look (which wheel object is shown, rim tints) is taken from src/data/g63-options.js
// and applied the same way as on the Build page, so the pictures always match the 3D car.
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/examples/jsm/loaders/DRACOLoader.js'
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js'
import { CATEGORIES, MODEL } from '../src/data/g63-options.js'
import { applyTint } from '../src/components/useBuildLook.js'

const SIZE = 640
const name = (n) => THREE.PropertyBinding.sanitizeNodeName(n)
// The wheel and tyre assemblies, and the front-left corner to photograph.
const WHEELS_ROOT = 'RootNode'
const FRONT_LEFT = 'fwheel.l.120__0.001'

const status = document.getElementById('status')
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
renderer.setPixelRatio(1)
renderer.setSize(SIZE, SIZE)
renderer.setClearColor(0x000000, 0)
renderer.toneMapping = THREE.ACESFilmicToneMapping
// Brighter than the car scene: small pictures need the spokes and rim lip to read clearly.
renderer.toneMappingExposure = 1.7
renderer.outputColorSpace = THREE.SRGBColorSpace
renderer.localClippingEnabled = true

const scene = new THREE.Scene()
const camera = new THREE.PerspectiveCamera(26, 1, 0.01, 100)

const draco = new DRACOLoader().setDecoderPath('/draco/')
const [gltf, hdr] = await Promise.all([
  new GLTFLoader().setDRACOLoader(draco).loadAsync(MODEL.url),
  new HDRLoader().loadAsync('/hdri/hdri.hdr'),
])
hdr.mapping = THREE.EquirectangularReflectionMapping
scene.environment = hdr
scene.add(new THREE.AmbientLight(0xffffff, 0.25))
const key = new THREE.DirectionalLight(0xffffff, 1.5)
key.position.set(5, 8, 5)
scene.add(key)

const model = gltf.scene
scene.add(model)
model.updateMatrixWorld(true)
const wheels = model.getObjectByName(name(WHEELS_ROOT))
const corner = model.getObjectByName(name(FRONT_LEFT))

// Show only the wheels, and only the front-left corner of them (the rims are one mesh for all four).
model.traverse((o) => o.isMesh && (o.visible = false))
const clip = [new THREE.Plane(new THREE.Vector3(1, 0, 0), -0.3), new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.8)]
wheels.traverse((o) => {
  if (!o.isMesh) return
  o.visible = true
  o.material = o.material.clone()
  o.material.clippingPlanes = clip
  o.userData.original = o.material.clone()
})

// Camera: from the outside of the car, slightly in front and above, looking at the wheel centre.
const centre = new THREE.Box3().setFromObject(corner).getCenter(new THREE.Vector3())
camera.position.copy(centre).addScaledVector(new THREE.Vector3(1, 0.12, 0.28).normalize(), 3.1)
camera.lookAt(centre)

const wheelGroup = CATEGORIES.flatMap((c) => c.groups).find((g) => g.id === 'wheels')
const out = {}
const box = document.getElementById('thumbs')
for (const option of wheelGroup.options) {
  // Apply this option's look: which wheel object is shown, and any rim tints.
  for (const [node, shown] of Object.entries(option.look?.nodes ?? {})) {
    const obj = model.getObjectByName(name(node))
    obj?.traverse((o) => o.isMesh && (o.visible = shown))
  }
  wheels.traverse((o) => {
    if (!o.isMesh) return
    const base = o.userData.original
    o.material.color.copy(base.color)
    const change = option.look?.materials?.[base.name]
    if (change?.tint) applyTint(o.material, base, change.tint)
  })
  renderer.render(scene, camera)
  const url = renderer.domElement.toDataURL('image/png')
  const file = option.image?.split('/').pop() ?? `${option.id}.png`
  out[file] = url
  const fig = document.createElement('figure')
  fig.innerHTML = `<img alt=""><figcaption><a download></a></figcaption>`
  fig.querySelector('img').src = url
  const a = fig.querySelector('a')
  a.href = url
  a.download = file.replace(/\.\w+$/, '.png')
  a.textContent = `${option.name} → ${file}`
  box.append(fig)
}
window.__thumbs = out
status.textContent = `Done: ${Object.keys(out).length} wheels.`
