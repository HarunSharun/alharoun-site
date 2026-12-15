import { useGLTFWithProgress, forgetModel } from '../gltfSetup.js'
import ModelFallback from './ModelFallback.jsx'
import { Component, Suspense, useCallback, useMemo, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { OrbitControls, Center, ContactShadows, Environment, Lightformer, useEnvironment, useProgress, useTexture } from '@react-three/drei'
import { GroundedSkybox } from 'three/examples/jsm/objects/GroundedSkybox.js'
import { Reflector } from 'three/examples/jsm/objects/Reflector.js'
import useBuildLook, { BUILD_MODEL_URL as MODEL_URL, BUILD_MODEL_URLS } from './useBuildLook.js'
import LoadingPoster from './LoadingPoster.jsx'
import ViewShift from './ViewShift.jsx'

const PLATFORM_Y = -0.9


// onGround: put the contact shadow exactly at the bottom of the tyres and make it soft, so the car
// sits on the ground (used with the HDRI on the Build page). onGroundHeight gets how far below the
// centre the tyres touch the ground, so the HDRI's ground can be put at that same height.
// unitScale: fixed scale (e.g. metres per model unit, for real-world size) instead of the default
// "make it 4 long".
function Car({ url, fit, transparent, onReady, onGround, onGroundHeight, unitScale, shadowKey, onBounds, onProgress }) {
  const { scene } = useGLTFWithProgress(url, onProgress)
  // Paint, wheel and spoiler options only exist on the Builder's G-Wagon model.
  const isBuildModel = BUILD_MODEL_URLS.includes(url)
  useBuildLook(scene, isBuildModel)
  // Visible world-space width at the orbit target; updates when the canvas resizes.
  const viewportWidth = useThree((s) => s.viewport.width)

  // Unscaled model size. The GLTF scene is cached and shared between pages,
  // so divide out whatever scale was applied to it last.
  const rawSize = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene)
    return box.getSize(new THREE.Vector3()).divideScalar(scene.scale.x || 1)
  }, [scene])

  // fit: make the car's length span that fraction of the canvas width.
  const scale = fit
    ? (viewportWidth * fit) / Math.max(rawSize.x, rawSize.z)
    : (unitScale ?? 4 / Math.max(rawSize.x, rawSize.y, rawSize.z))
  // Car is centred on the origin, so its wheels sit at minus half its height.
  const groundY = fit || onGround ? -(rawSize.y * scale) / 2 : PLATFORM_Y
  // Hero (fit) mode: raise the car a little so its soft shadow isn't cut off by the bottom edge
  // (the cut-off line shows on the light Day background).
  const lift = fit ? rawSize.y * scale * 0.3 : 0

useEffect(() => {
  scene.traverse((obj) => {
    if (obj.isMesh) obj.castShadow = true
  })
}, [scene])
useEffect(() => {
  if (onGround) onGroundHeight?.(-groundY)
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [onGround, groundY])
// The car's outer box in the scene (after scaling and centring), for keeping the camera outside it.
useEffect(() => {
  if (!onBounds) return
  scene.updateWorldMatrix(true, true)
  onBounds(new THREE.Box3().setFromObject(scene))
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [scene, scale])
// Tell the parent the model is in the scene (the showcase waits for this before fading it in).
useEffect(() => {
  onReady?.(scene)
  // eslint-disable-next-line react-hooks/exhaustive-deps
}, [scene])
  return (
    <group position={[0, lift, 0]}>
      <Center cacheKey={scale}>
        <primitive object={scene} scale={scale} />
      </Center>
      {onGround ? (
        // Soft, close shadow (sizes in metres): only the lower body darkens the ground, as under an
        // overcast sky.
        // The car is parked, so the shadow is drawn once and again only when the build changes
        // (shadowKey; e.g. the bull bar or spoiler changes its outline).
        <ContactShadows key={shadowKey} frames={1} position={[0, groundY + 0.005, 0]} opacity={0.85} blur={1.8} far={2} scale={11} resolution={1024} />
      ) : (
        <ContactShadows
          position={[0, groundY + 0.01, 0]}
          opacity={transparent ? 0.45 : 0.9}
          blur={transparent ? 3.5 : 2.8}
          far={5}
          scale={12}
          resolution={1024}
        />
      )}
    </group>
  )
}

// Image-based lighting from an HDRI (equirectangular .hdr): it lights the car and is what the paint,
// chrome and glass reflect. It is also shown all around the car as a GroundedSkybox: a dome whose
// lower half is a real flat floor, placed exactly at the tyres (groundY). Being real geometry, the
// floor stays fixed in the world while the camera moves, so the car never slides over it.
//   captureHeight  how high the HDRI's camera was above its ground, in metres (sets its scale)
//   radius         how far the flat floor reaches before it curves up into the sky, in metres
//   background     optional ordinary picture (JPG/WebP) of the same HDRI, already tone-mapped (see
//                  scripts/make-hdri-assets.mjs): shown as the surroundings instead of the HDRI itself,
//                  so a small HDRI can do the lighting while the visible photo stays sharp
// Suspends while the file loads; onReady fires once it is in the scene.
function HdriEnvironment({ file, background, groundY, captureHeight, radius, onReady }) {
  const texture = useEnvironment({ files: file })
  const scene = useThree((s) => s.scene)
  const invalidate = useThree((s) => s.invalidate)
  const skybox = useMemo(() => {
    const sky = new GroundedSkybox(background ?? texture, captureHeight, radius)
    // The picture is already tone-mapped exactly like the HDRI would be, so draw it as it is.
    if (background) sky.material.toneMapped = false
    sky.renderOrder = -1 // drawn first, behind everything
    sky.userData.isSkybox = true // hidden when taking the "Share your build" picture
    return sky
  }, [texture, background, captureHeight, radius])
  useEffect(() => {
    const undo = setSceneEnvironment(scene, texture)
    invalidate()
    return undo
  }, [scene, texture, invalidate])
  useEffect(() => () => {
    skybox.geometry.dispose()
    skybox.material.dispose()
  }, [skybox])
  useEffect(() => {
    onReady()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  // The skybox's centre is the HDRI camera position, captureHeight above its floor.
  return <primitive object={skybox} position-y={groundY + captureHeight} />
}

// The background picture for HdriEnvironment. Sampled like the HDRI was (no mipmaps, linear), so
// the ground looks just as crisp as before.
function BackgroundHdri(props) {
  const background = useTexture(props.backgroundFile, (t) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.generateMipmaps = false
    t.minFilter = THREE.LinearFilter
    t.magFilter = THREE.LinearFilter
  })
  return <HdriEnvironment {...props} background={background} />
}

// Lights and reflects the scene with this texture; returns the undo for effect cleanup.
function setSceneEnvironment(scene, texture) {
  const previous = scene.environment
  scene.environment = texture
  return () => {
    scene.environment = previous
  }
}

// Real mirrors: a flat Reflector (it renders the scene as seen in the mirror) shaped like each glass
// and laid 2 mm in front of it. A mirror only renders while it is on screen.
// mirrors: [{ centre, normal, outline }] in the scene's units (see MODEL.mirrors); outline is the glass
// shape as [x, y] points in its plane. (Or width, height, radius for a rounded rectangle.)
const MIRROR_GAP = 0.002
const MIRROR_TINT = 0xcfcfcf // real mirror glass reflects about 80% of the light
function roundedRect(w, h, r) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return new THREE.ShapeGeometry(s, 12)
}
// Keeping mirrors cheap (each reflection is a full extra render of the scene):
//  - only for the main camera: a mirror seen inside another mirror keeps its last picture, instead
//    of mirrors rendering each other's reflections (that made rear views ~11x the work)
//  - while the camera moves, every MIRROR_EVERY-th frame; when it stops, one more exact update
//  - the see-through glass inside a reflection at a quarter of the size
const MIRROR_EVERY = 3
const MIRROR_SETTLE_MS = 150
function throttleMirror(mirror, getMainCamera, invalidate) {
  const render = mirror.onBeforeRender
  const lastCamera = new THREE.Matrix4()
  let frame = 0
  let settle = null
  mirror.onBeforeRender = function (renderer, scene, camera, ...rest) {
    if (camera !== getMainCamera()) return
    const moving = !lastCamera.equals(camera.matrixWorld)
    lastCamera.copy(camera.matrixWorld)
    if (moving) {
      clearTimeout(settle)
      settle = setTimeout(invalidate, MIRROR_SETTLE_MS) // a final exact update once it stops
      if (frame++ % MIRROR_EVERY !== 0) return
    }
    const glass = renderer.transmissionResolutionScale
    renderer.transmissionResolutionScale = 0.25
    render.call(this, renderer, scene, camera, ...rest)
    renderer.transmissionResolutionScale = glass
  }
  return () => clearTimeout(settle)
}

function Mirrors({ mirrors }) {
  const getThree = useThree((s) => s.get)
  const objects = useMemo(() => {
    const size = 256 // enough for a mirror's size on screen, and cheap to redraw
    return mirrors.map((m) => {
      const shape = m.outline
        ? new THREE.ShapeGeometry(new THREE.Shape(m.outline.map(([x, y]) => new THREE.Vector2(x, y))))
        : roundedRect(m.width, m.height, m.radius)
      const mirror = new Reflector(shape, {
        textureWidth: size,
        textureHeight: size,
        color: MIRROR_TINT,
        clipBias: 0.003,
      })
      const normal = new THREE.Vector3(...m.normal).normalize()
      mirror.position.set(...m.centre).addScaledVector(normal, MIRROR_GAP)
      mirror.lookAt(mirror.position.clone().add(normal)) // its front (+z) faces out of the glass
      mirror.name = `mirror-${m.name ?? ''}`
      return mirror
    })
  }, [mirrors])
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    const stops = objects.map((o) => throttleMirror(o, () => getThree().camera, invalidate))
    invalidate()
    return () => {
      stops.forEach((stop) => stop())
      objects.forEach((o) => o.dispose())
    }
  }, [objects, invalidate, getThree])
  return objects.map((o) => <primitive key={o.uuid} object={o} />)
}

// The built-in studio lighting (fill lights and soft light panels for reflections).
function StudioLights() {
  return (
    <>
      <directionalLight position={[-6, 4, -5]} intensity={1.8} />
      <hemisphereLight args={['#ffffff', '#444444', 0.8]} />
      <Environment resolution={256}>
        <Lightformer form="rect" intensity={4} position={[0, 5, -5]} scale={[10, 4, 1]} />
        <Lightformer form="rect" intensity={2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="rect" intensity={2} position={[6, 2, 3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer form="ring" intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={4} />
      </Environment>
    </>
  )
}

class HdriBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('HDRI could not be loaded, using studio lights:', error?.message)
    this.props.onError?.()
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

// Build page camera. Flies smoothly (FLY_MS, ease-in-out) to a view whenever `view` or `viewKey`
// changes (see MODEL.views in src/data/g63-options.js):
//   { camera: [x, y, z], target: [x, y, z] }  stand there and look at that point (metres from the
//                                              car's centre); the visitor then orbits around target
//   ... inside: true, look: { yaw, pitch }     a cabin view: the camera stays put and dragging only
//                                              turns it (yaw/pitch degrees each way, no zoom, and the
//                                              scroll wheel does nothing), so it never leaves the cabin
//   ... fov                                    lens height in degrees for that view (default BASE_FOV)
//   ... hfov                                   or: lens width across the screen, so the same width
//                                              fits on any screen shape (capped 30-95 degrees tall)
//   { auto: true } (or no view)               the default view: the whole car (a sphere of `radius`)
//                                              from `direction`, framed for the canvas shape
// It also re-frames when the canvas is resized (e.g. the phone sheet), unless the visitor has turned or
// zoomed the car since: then the camera stays where they left it until they pick a view or press
// "Reset view". Outside, grabbing the car during a flight hands it to the visitor at once.
const FLY_MS = 1000
const BASE_FOV = 40
const LOOK_POINT = 0.05 // inside: the orbit point sits just in front of the camera, so orbiting turns it
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)
const wrapAngle = (a) => THREE.MathUtils.euclideanModulo(a + Math.PI, Math.PI * 2) - Math.PI

// bounds: the car's outer box; outside views keep the camera at least KEEP_OUT from it (zooming or
// orbiting stops at that shell instead of passing into the body). Cabin views and flights are free.
const KEEP_OUT = 0.25
function CameraRig({ radius, direction, view, viewKey, bounds }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const invalidate = useThree((s) => s.invalidate)
  const canvas = useThree((s) => s.gl.domElement)
  const width = useThree((s) => s.size.width)
  const height = useThree((s) => s.size.height)
  const flight = useRef(null)
  const placed = useRef(false)
  const outsideLimits = useRef(null) // the controls' own limits, used for outside views
  const insideNow = useRef(false)
  // The visitor has turned or zoomed the car since the camera was last placed. A resize then leaves
  // the camera where they put it (on iPhones the address bar showing or hiding while the page scrolls
  // resizes the window); only a new view, or "Reset view", moves it.
  const userMoved = useRef(false)
  const lastRequest = useRef(null) // the view / viewKey the camera was last sent to

  // Where the camera is looking: inside, extend the very close orbit point out to a real distance,
  // so a flight turns the view smoothly instead of swinging around a point at the camera.
  const currentLook = () => {
    if (!insideNow.current) return controls.target.clone()
    const dir = controls.target.clone().sub(camera.position).normalize()
    return camera.position.clone().addScaledVector(dir, 3)
  }

  // Limits while flying: none, so nothing pulls the camera off its path.
  const freeLimits = () => {
    Object.assign(controls, {
      minDistance: 0, maxDistance: Infinity, minPolarAngle: 0, maxPolarAngle: Math.PI,
      minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity,
    })
  }

  // Arrived: outside, orbit around the look point with the usual limits; inside, put the orbit point
  // just in front of the camera and only allow turning the view.
  const arrive = (look, inside, lookLimits) => {
    insideNow.current = inside
    if (!inside) {
      controls.target.copy(look)
      Object.assign(controls, outsideLimits.current)
      controls.update()
      return
    }
    const dir = look.clone().sub(camera.position).normalize()
    controls.target.copy(camera.position).addScaledVector(dir, LOOK_POINT)
    const yaw = THREE.MathUtils.degToRad(lookLimits?.yaw ?? 60)
    const pitch = THREE.MathUtils.degToRad(lookLimits?.pitch ?? 30)
    const offset = dir.clone().negate() // camera seen from the orbit point
    const azimuth = Math.atan2(offset.x, offset.z)
    const polar = Math.acos(THREE.MathUtils.clamp(offset.y, -1, 1))
    Object.assign(controls, {
      minDistance: LOOK_POINT, maxDistance: LOOK_POINT, enableZoom: false,
      minAzimuthAngle: wrapAngle(azimuth - yaw), maxAzimuthAngle: wrapAngle(azimuth + yaw),
      minPolarAngle: Math.max(0.05, polar - pitch), maxPolarAngle: Math.min(Math.PI - 0.05, polar + pitch),
    })
    controls.update()
  }

  useEffect(() => {
    if (!controls) return
    const request = { view, viewKey, radius, direction }
    const prev = lastRequest.current
    const resizeOnly =
      prev && prev.view === view && prev.viewKey === viewKey && prev.radius === radius && prev.direction === direction
    if (resizeOnly && userMoved.current) return
    lastRequest.current = request
    userMoved.current = false
    outsideLimits.current ??= {
      minDistance: controls.minDistance, maxDistance: controls.maxDistance, enableZoom: controls.enableZoom,
      minPolarAngle: controls.minPolarAngle, maxPolarAngle: controls.maxPolarAngle,
      minAzimuthAngle: controls.minAzimuthAngle, maxAzimuthAngle: controls.maxAzimuthAngle,
    }
    let look
    let position
    if (view?.camera && view?.target) {
      look = new THREE.Vector3(...view.target)
      position = new THREE.Vector3(...view.camera)
      // Outside close-ups are set up for a screen at least as wide as tall. On a narrow phone screen,
      // step back along the same line so the same width of the part still fits (up to 1.6x).
      const aspect = width / height
      if (!view.inside && aspect < 1) {
        const back = Math.min(1 / aspect, 1.6)
        position = look.clone().add(position.clone().sub(look).multiplyScalar(back))
      }
    } else {
      look = new THREE.Vector3()
      const vFov = THREE.MathUtils.degToRad(BASE_FOV)
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (width / height))
      // Portrait screens (phones) are limited by their width. Seen from the default angle the car
      // needs less width than its whole turning circle, so frame it tighter there: bigger car.
      const fitRadius = width < height ? radius * 0.88 : radius
      const distance = fitRadius / Math.sin(Math.min(vFov, hFov) / 2)
      position = new THREE.Vector3(...direction).normalize().multiplyScalar(distance)
    }
    const inside = !!view?.inside
    // hfov: a lens width across the screen, turned into the camera's (vertical) fov for this canvas.
    const fov = view?.hfov
      ? THREE.MathUtils.clamp(
          THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(view.hfov) / 2) / (width / height))),
          30,
          95
        )
      : (view?.fov ?? BASE_FOV)
    if (!placed.current) {
      // First time: jump straight there.
      placed.current = true
      freeLimits()
      camera.position.copy(position)
      camera.fov = fov
      camera.updateProjectionMatrix()
      arrive(look, inside, view?.look)
      return
    }
    const fromLook = currentLook()
    freeLimits()
    controls.enableZoom = false
    invalidate() // start drawing frames for the flight
    flight.current = {
      fromPosition: camera.position.clone(),
      fromLook,
      toPosition: position,
      toLook: look,
      fromFov: camera.fov,
      toFov: fov,
      inside,
      lookLimits: view?.look,
      start: performance.now(),
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera, controls, width, height, radius, direction, view, viewKey])

  // Inside, the scroll wheel does nothing (zoom is off) instead of scrolling the page.
  useEffect(() => {
    const block = (e) => insideNow.current && e.preventDefault()
    canvas.addEventListener('wheel', block, { passive: false })
    return () => canvas.removeEventListener('wheel', block)
  }, [canvas])

  // Outside, the visitor takes over mid-flight: stop where it is. (Inside flights always finish, so
  // the camera can't be left half-way through the body.)
  useEffect(() => {
    if (!controls) return
    const stop = () => {
      userMoved.current = true // a drag or zoom by the visitor (OrbitControls 'start')
      const f = flight.current
      if (!f || f.inside) return
      flight.current = null
      arrive(controls.target.clone(), false)
    }
    controls.addEventListener('start', stop)
    return () => controls.removeEventListener('start', stop)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [controls])

  useFrame(() => {
    const f = flight.current
    if (!f || !controls) return
    const t = Math.min(1, (performance.now() - f.start) / FLY_MS)
    const e = easeInOut(t)
    camera.position.lerpVectors(f.fromPosition, f.toPosition, e)
    controls.target.lerpVectors(f.fromLook, f.toLook, e)
    camera.fov = THREE.MathUtils.lerp(f.fromFov, f.toFov, e)
    camera.updateProjectionMatrix()
    controls.update()
    if (t === 1) {
      flight.current = null
      arrive(f.toLook, f.inside, f.lookLimits)
    }
    invalidate() // keep drawing until the flight (and the controls' easing) settles
  })

  // Outside views: if a zoom or orbit would put the camera inside the car's shell, move it back out
  // along its own line of sight to the shell's surface.
  const shell = useMemo(() => bounds?.clone().expandByScalar(KEEP_OUT) ?? null, [bounds])
  useFrame(() => {
    if (!shell || !controls || flight.current || insideNow.current) return
    if (!shell.containsPoint(camera.position)) return
    const out = camera.position.clone().sub(controls.target)
    if (out.lengthSq() < 1e-8) out.set(0, 0, 1)
    const exit = new THREE.Ray(camera.position.clone(), out.normalize()).intersectBox(shell, new THREE.Vector3())
    if (!exit) return
    camera.position.copy(exit)
    controls.update()
    invalidate()
  })
  return null
}

function LoadingText() {
  const { active, progress } = useProgress()
  if (!active) return null
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        display: 'grid',
        placeItems: 'center',
        pointerEvents: 'none',
        color: 'var(--muted, #888)',
        fontWeight: 600,
      }}
    >
      {Math.round(progress)}%
    </div>
  )
}

// If the 3D model fails to load (e.g. weak mobile connection), the page carries on: the visitor sees
// the loading picture with a "Tap to retry" button (no error message), and the error goes to the console.
class ModelErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('3D car could not be loaded:', error)
    this.props.onError?.(error)
  }
  retry = () => {
    this.props.onRetry?.()
    this.setState({ failed: false })
  }
  render() {
    if (!this.state.failed) return this.props.children
    return <ModelFallback image={this.props.poster} plain={this.props.plain} onRetry={this.retry} />
  }
}

// Suspension bounce (AMG Active Ride Control on the Build page): each time bounceKey goes up, the
// whole car dips and rebounds twice over about a second, then settles. It starts once the camera
// has finished flying to the option's view (FLY_MS), so it is seen. Off for reduced motion.
const BOUNCE_MS = 1000
const BOUNCE_DEPTH = 0.035 // metres at the first dip
function Bounce({ bounceKey, disabled, children }) {
  const ref = useRef(null)
  const start = useRef(null)
  const invalidate = useThree((s) => s.invalidate)
  useEffect(() => {
    if (!bounceKey || disabled) return
    const t = setTimeout(() => {
      start.current = performance.now()
      invalidate() // the Build page only draws on demand: start the frames
    }, FLY_MS)
    return () => clearTimeout(t)
  }, [bounceKey, disabled, invalidate])
  useFrame(() => {
    if (start.current == null || !ref.current) return
    const t = (performance.now() - start.current) / BOUNCE_MS
    if (t >= 1) {
      ref.current.position.y = 0
      start.current = null
    } else {
      // Two soft bounces (2 per second), fading out: down first, like a car settling on its springs.
      ref.current.position.y = -BOUNCE_DEPTH * Math.exp(-3 * t) * Math.sin(2 * Math.PI * 2 * t)
    }
    invalidate()
  })
  return <group ref={ref}>{children}</group>
}

// plain: no frame/background, auto-rotates only (no mouse/touch control).
// height: optional CSS height (e.g. a CSS variable) to override the default.
// Used by the home page showcase (all optional, the Builder uses the defaults):
//   url      which 3D file to show (default: the Builder's G-Wagon)
//   rotate   false pauses the turning (e.g. while the visitor holds the car)
//   active   false stops drawing frames completely (hero off-screen or tab hidden)
//   onReady  called with the loaded scene once the car is on screen
//   onError  called if the file can't be loaded
// cameraPosition: optional starting camera position.
// frameRadius: optional; keeps the whole car in view at any canvas shape, looking from
//   cameraPosition's direction (see CameraRig).
// view, viewKey: optional camera view to fly to (needs frameRadius; see CameraRig). Changing
//   viewKey flies there again, e.g. for a "Reset view" button.
// environmentFile: optional HDRI (.hdr) used for lighting, reflections and the surroundings instead
//   of the built-in studio lights; a loading cover stays up until both the car and the HDRI are ready.
// backgroundFile: optional sharp, already tone-mapped picture of the same HDRI shown as the
//   surroundings, so environmentFile can be a small HDRI used only for lighting (see HdriEnvironment).
// environmentGround: { captureHeight, radius } for the HDRI's ground, in the same units as the car
//   (see HdriEnvironment).
// unitScale: fixed model scale, e.g. metres per model unit for a real-world-size car.
// lookKey: changes whenever the build changes (redraws the parked car's contact shadow).
// With environmentFile (the Build page) the scene is only drawn when something changes (a drag, a
// camera flight, a new option), not 60 times a second.
// mirrors: optional real mirror surfaces (see Mirrors), shown once the car has loaded.
// "Share your build" picture: captureRef.current(width, height) renders the car as it is configured
// right now (paint, wheels, parts) from the default three-quarter angle, framed to fill the picture,
// on a transparent background (the street photo is hidden), and returns it as a PNG data URL.
// It draws into the page's own canvas at the picture size and puts everything back in the same
// moment, so nothing flickers on screen.
function Snapshot({ captureRef, bounds, direction, radius }) {
  const get = useThree((s) => s.get)
  useEffect(() => {
    if (!captureRef) return
    captureRef.current = (width, height) => {
      const { gl, scene, invalidate } = get()
      const center = bounds ? bounds.getCenter(new THREE.Vector3()) : new THREE.Vector3()
      const fov = 26
      const cam = new THREE.PerspectiveCamera(fov, width / height, 0.05, 500)
      // Fill the picture with the car itself: project its box from far away, then move in until its
      // outline takes ~94% of the width or ~88% of the height, whichever comes first.
      const dir = new THREE.Vector3(...direction).normalize()
      const place = (d) => {
        cam.position.copy(dir).multiplyScalar(d).add(center)
        cam.lookAt(center)
        cam.updateMatrixWorld()
      }
      let distance = radius * 6
      if (bounds) {
        place(distance)
        const corners = []
        for (const x of [bounds.min.x, bounds.max.x])
          for (const y of [bounds.min.y, bounds.max.y])
            for (const z of [bounds.min.z, bounds.max.z]) corners.push(new THREE.Vector3(x, y, z).project(cam))
        const spanX = Math.max(...corners.map((c) => Math.abs(c.x)))
        const spanY = Math.max(...corners.map((c) => Math.abs(c.y)))
        distance *= Math.max(spanX / 0.94, spanY / 0.88)
      }
      place(distance)

      const hidden = []
      scene.traverse((o) => {
        if (o.userData.isSkybox && o.visible) {
          o.visible = false
          hidden.push(o)
        }
      })
      const background = scene.background
      scene.background = null
      const size = gl.getSize(new THREE.Vector2())
      const pixelRatio = gl.getPixelRatio()
      const clearColor = gl.getClearColor(new THREE.Color())
      const clearAlpha = gl.getClearAlpha()
      let url = null
      try {
        gl.setPixelRatio(1)
        gl.setSize(width, height, false)
        gl.setClearColor(0x000000, 0)
        gl.render(scene, cam)
        url = gl.domElement.toDataURL('image/png')
      } finally {
        gl.setClearColor(clearColor, clearAlpha)
        gl.setPixelRatio(pixelRatio)
        gl.setSize(size.x, size.y, false)
        scene.background = background
        hidden.forEach((o) => (o.visible = true))
        invalidate()
      }
      return url
    }
    return () => {
      captureRef.current = null
    }
  }, [captureRef, get, bounds, direction, radius])
  return null
}

export default function CarModel3D({ captureRef, insetBottom, poster, plain = false, fit, height, url = MODEL_URL, rotate = true, active = true, onReady, onError, cameraPosition = [6.5, 2.5, 8], frameRadius, view = null, viewKey = 0, environmentFile, backgroundFile, environmentGround = { captureHeight: 1.7, radius: 40 }, unitScale, mirrors, lookKey, bounceKey = 0 }) {
  // The loading % is shared by every 3D file on the page, so hide ours once our own car is in.
  const [ready, setReady] = useState(false)
  const [environmentReady, setEnvironmentReady] = useState(false)
  const [groundHeight, setGroundHeight] = useState(1) // replaced by the car's measured value
  const [carBounds, setCarBounds] = useState(null) // the car's outer box, to keep the camera outside
  // Download progress of the car file in bytes, for the loading placeholder's bar. Only re-renders
  // when the shown percentage changes (progress events come many times a second).
  const [carProgress, setCarProgress] = useState(null)
  const onCarProgress = useCallback((e) => {
    if (!e.lengthComputable) return
    const pct = Math.floor((e.loaded / e.total) * 100) / 100
    setCarProgress((p) => (p === pct ? p : pct))
  }, [])
  const hdri = !!environmentFile
  const Hdri = backgroundFile ? BackgroundHdri : HdriEnvironment
  const handleReady = (scene) => {
    setReady(true)
    onReady?.(scene)
  }
  const transparent = plain
  const interactive = !plain
  // Visitors who turned on "reduce motion" in their device settings get a still car.
  const reduceMotion =
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  return (
    <div
      style={{
        position: 'relative',
        width: '100%',
        height: height ?? (plain ? 'clamp(240px, 75vw, 420px)' : 420),
        borderRadius: plain ? 0 : 4,
        background: plain ? 'transparent' : 'var(--viewer-bg)',
      }}
    >
      <ModelErrorBoundary
        onError={onError}
        poster={poster}
        plain={plain}
        // Download the car again from scratch, with the loading picture and bar from the start.
        onRetry={() => {
          forgetModel(url)
          setCarProgress(null)
        }}
      >
      <Canvas
        // "percentage" = PCFShadowMap. The default (soft = PCFSoftShadowMap) was removed in three r18x
        // and only logs a warning before falling back to PCF anyway.
        // HDRI mode: no shadow map (nothing on that page receives it; the contact shadow is separate)
        // and frames only on demand.
        shadows={hdri ? false : 'percentage'}
        frameloop={active ? (hdri ? 'demand' : 'always') : 'never'}
        camera={{ position: cameraPosition, fov: 40 }}
        // Capped pixel ratio: phones (DPR 3) otherwise render a huge buffer and can drop the WebGL context.
        dpr={[1, 1.5]}
        gl={{ alpha: true }}
        // Transparent mode: clear to fully transparent so the page background shows through.
        onCreated={({ gl }) => {
          if (transparent) gl.setClearColor(0x000000, 0)
          // The see-through glass needs an extra render of the scene behind it; half size looks the
          // same through tinted windows and costs a quarter of the work.
          if (hdri) gl.transmissionResolutionScale = 0.5
        }}
        // Display-only: let touches/clicks fall through so the page scrolls normally.
        style={interactive ? undefined : { pointerEvents: 'none' }}
      >
        {/* With an HDRI the sky does most of the lighting; a soft key light keeps the car bright on small screens. */}
        <ambientLight intensity={hdri ? 0.25 : 1.0} />
        <directionalLight
  position={[5, 8, 5]}
  intensity={hdri ? 1.5 : 3.5}
  castShadow={!hdri}
  shadow-mapSize={[1024, 1024]}
  shadow-bias={-0.0005}
  shadow-camera-left={-6}
  shadow-camera-right={6}
  shadow-camera-top={6}
  shadow-camera-bottom={-6}
/>
        {hdri ? (
          // If the HDRI can't be loaded, fall back to the studio lights instead of losing the car.
          <HdriBoundary fallback={<StudioLights />} onError={() => setEnvironmentReady(true)}>
            <Suspense fallback={null}>
              <Hdri
                file={environmentFile}
                backgroundFile={backgroundFile}
                groundY={-groundHeight}
                captureHeight={environmentGround.captureHeight}
                radius={environmentGround.radius}
                onReady={() => setEnvironmentReady(true)}
              />
            </Suspense>
          </HdriBoundary>
        ) : (
          <StudioLights />
        )}

        <Bounce bounceKey={bounceKey} disabled={reduceMotion}>
          <Suspense fallback={null}>
            <Car url={url} fit={fit} transparent={transparent} onReady={handleReady} onGround={hdri} onGroundHeight={setGroundHeight} unitScale={unitScale} shadowKey={lookKey} onBounds={frameRadius ? setCarBounds : undefined} onProgress={onCarProgress} />
          </Suspense>
          {mirrors && ready && <Mirrors mirrors={mirrors} />}
        </Bounce>
        {insetBottom != null && <ViewShift insetBottom={insetBottom} />}
        {captureRef && frameRadius && (
          <Snapshot captureRef={captureRef} bounds={carBounds} direction={cameraPosition} radius={frameRadius} />
        )}
        {frameRadius && <CameraRig radius={frameRadius} direction={cameraPosition} view={view} viewKey={viewKey} bounds={carBounds} />}
        <OrbitControls
          // makeDefault: lets CameraRig find the controls.
          makeDefault
          // Keep `enabled` true: drei only calls controls.update() each frame while enabled,
          // and autoRotate needs that. Display-only mode turns off the individual inputs instead.
          enableRotate={interactive}
          enableZoom={interactive}
          autoRotate={rotate && !reduceMotion}
          autoRotateSpeed={1.2}
          enablePan={false}
          // Build page (metres): close enough for the wheel and interior close-ups, and never far or
          // high enough to look down on the photo ground, where a projected HDRI stops looking real.
          minDistance={1.5}
          maxDistance={16}
          minPolarAngle={Math.PI / 2 - 0.6}
          maxPolarAngle={Math.PI / 2.05}
        />
      </Canvas>
      {hdri ? (
        // Still picture of the car until the car and the sky have both loaded, then a fade into the 3D.
        <LoadingPoster
          image={poster}
          show={!ready || !environmentReady}
          progress={carProgress == null ? null : carProgress * (environmentReady ? 1 : 0.95)}
        />
      ) : (
        !ready && <LoadingText />
      )}
      </ModelErrorBoundary>
    </div>
  )
}


// No useGLTF.preload here: this file is part of every page, so a preload would make every page (home,
// Guess, Browse) download the 18 MB G 63 in the background. The Build page loads it when it opens.
