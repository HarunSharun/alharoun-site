import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, Center, ContactShadows, Environment, Lightformer } from '@react-three/drei'
import { useGLTFWithProgress, forgetModel } from '../gltfSetup.js'
import LoadingPoster from './LoadingPoster.jsx'
import ModelFallback from './ModelFallback.jsx'
import ViewShift from './ViewShift.jsx'

// Downloads the next question's model into the browser cache after the current car is showing, at
// low priority, so the next visit starts faster. Skipped when the visitor has asked to save data or is
// on a slow connection.
function prefetchModel(url) {
  if (!url || typeof document === 'undefined') return
  const conn = navigator.connection
  if (conn?.saveData || /(^|-)2g|3g/.test(conn?.effectiveType ?? '')) return
  if (document.querySelector(`link[rel="prefetch"][href="${url}"]`)) return
  const link = document.createElement('link')
  link.rel = 'prefetch'
  link.href = url
  document.head.appendChild(link)
}

// If the car's file can't be loaded, show its loading picture with a "Tap to retry" button instead of
// an error message. The error is logged to the console for debugging.
class ViewerBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  componentDidCatch(error) {
    console.warn('Guess 3D car could not be loaded:', error)
  }

  retry = () => {
    forgetModel(this.props.url) // otherwise the loader hands back the same failed download
    this.setState({ failed: false })
  }

  render() {
    if (this.state.failed) {
      return (
        <div style={{ position: 'relative', height: '100%', background: 'var(--viewer-bg)' }}>
          <ModelFallback image={this.props.poster} fit="contain" onRetry={this.retry} />
        </div>
      )
    }
    return this.props.children
  }
}

function Model({ url, onSize, onProgress }) {
  const { scene } = useGLTFWithProgress(url, onProgress)

  const scale = useMemo(() => {
    const box = new THREE.Box3().setFromObject(scene)
    const size = box.getSize(new THREE.Vector3())
    return 4 / Math.max(size.x, size.y, size.z)
  }, [scene])

  // Tell the viewer where the car ended up (after scaling and centring) so the camera and the ground
  // shadow can be placed on it. Runs after <Center> has moved the car.
  useEffect(() => {
    scene.updateWorldMatrix(true, true)
    onSize?.(new THREE.Box3().setFromObject(scene))
  }, [scene, scale, onSize])

  return (
    <Center bottom>
      <primitive object={scene} scale={scale} />
    </Center>
  )
}

// Frames the car as big as the viewer allows without cutting it off while it turns: the camera stands
// back just far enough for the car's turning circle (a sphere around it) to fill the viewer's width.
// A tall phone screen gets a further camera, a wide desktop one a closer camera. Runs only when the
// viewer or the car changes, so it never fights the visitor's own zoom.
const FOV = 30
const CAR_DIR = new THREE.Vector3(6, 2.5, 7).normalize()
// insetTop / insetBottom: on phones, pixels covered by the floating question bar and the answers; the
// car is framed to fit the clear area between them, not the whole canvas.
// After the first framing, a resize (on iPhones the address bar showing or hiding while the page
// scrolls changes the viewer's height) keeps the car turned the way it is: the camera stays in its
// current direction and only moves nearer or further, so the car keeps its size on screen. A zoom the
// visitor chose (desktop) is kept in proportion.
function FitCamera({ carBox, insetTop = 0, insetBottom = 0 }) {
  const { camera, size, controls } = useThree()
  const fitted = useRef(null) // { box, distance } of the last framing
  useEffect(() => {
    if (!carBox) return
    const carSize = carBox.getSize(new THREE.Vector3())
    const visibleHeight = Math.max(120, size.height - insetTop - insetBottom)
    const aspect = size.width / visibleHeight
    const fullHalfV = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfV = Math.atan(Math.tan(fullHalfV) * (visibleHeight / Math.max(1, size.height)))
    const halfH = Math.atan(Math.tan(halfV) * aspect)
    const radius = Math.hypot(carSize.x, carSize.z) / 2 // the car turning seen from above
    const d = (radius * 1.08) / Math.sin(Math.min(halfH, halfV * 1.6))
    const targetY = carBox.min.y + carSize.y * 0.42
    const target = new THREE.Vector3(0, targetY, 0)
    const last = fitted.current
    if (last && last.box === carBox) {
      // Same car, new size: keep the direction (and any zoom), only re-fit the distance.
      const offset = camera.position.clone().sub(last.target)
      const distance = offset.length() * (d / last.distance)
      camera.position.copy(target).addScaledVector(offset.normalize(), distance)
    } else {
      camera.position.copy(CAR_DIR).multiplyScalar(d).add(target)
    }
    fitted.current = { box: carBox, distance: d, target }
    camera.updateProjectionMatrix()
    if (controls) {
      controls.target.set(0, targetY, 0)
      controls.update()
    } else {
      camera.lookAt(0, targetY, 0)
    }
  }, [camera, size.width, size.height, controls, carBox, insetTop, insetBottom])
  return null
}

// The camera's fixed height angle on phones (see `phone` below): the default view's.
const PHONE_POLAR = Math.acos(CAR_DIR.y)

// phone: touch-friendly mode. Only sideways drags turn the car (its height angle is fixed), there is
// no pinch zoom or panning, and a vertical swipe on the car scrolls the page (touch-action: pan-y in
// index.css). insetTop / insetBottom: pixels covered by the page's floating bar and answers, so the
// car is framed in the clear area between them.
export default function GuessViewer({ url, prefetch, poster, phone = false, insetTop = 0, insetBottom = 0 }) {
  const [carBox, setCarBox] = useState(null)
  const [bytes, setBytes] = useState({ loaded: 0, total: 0 })
  // Progress events come many times a second; only re-render when the shown tenth of a MB changes.
  const onProgress = useCallback((e) => {
    const next = { loaded: Math.floor(e.loaded / 104858), total: e.lengthComputable ? e.total : 0 }
    setBytes((b) => (Math.floor(b.loaded / 104858) === next.loaded && b.total === next.total ? b : { loaded: e.loaded, total: next.total }))
  }, [])
  const ready = carBox !== null

  useEffect(() => {
    if (!ready || !prefetch || prefetch === url) return
    // When the browser is idle, or after 3 s at the latest (the turning car keeps it busy).
    const run = () => prefetchModel(prefetch)
    if (window.requestIdleCallback) window.requestIdleCallback(run, { timeout: 3000 })
    else setTimeout(run, 1500)
  }, [ready, prefetch, url])

  return (
    <ViewerBoundary key={url} url={url} poster={poster}>
      <div
        style={{
          position: 'relative',
          width: '100%',
          height: '100%',
          background: 'var(--viewer-bg)',
        }}
      >
        <Canvas camera={{ position: [6, 2.5, 7], fov: FOV }} dpr={[1, 2]}>
          <ambientLight intensity={1.0} />
          <directionalLight position={[5, 8, 5]} intensity={3.5} />
          <directionalLight position={[-6, 4, -5]} intensity={1.8} />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={4} position={[0, 5, -5]} scale={[10, 4, 1]} />
            <Lightformer form="rect" intensity={2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={2} position={[6, 2, 3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
          </Environment>
          <Suspense fallback={null}>
            <Model url={url} onSize={setCarBox} onProgress={onProgress} />
            <ContactShadows position={[0, (carBox?.min.y ?? 0) + 0.01, 0]} opacity={0.9} blur={2.8} far={5} scale={12} resolution={1024} />
          </Suspense>
          <FitCamera carBox={carBox} insetTop={phone ? insetTop : 0} insetBottom={phone ? insetBottom : 0} />
          {phone && <ViewShift insetTop={insetTop} insetBottom={insetBottom} />}
          <OrbitControls
            makeDefault
            autoRotate
            autoRotateSpeed={1.2}
            enablePan={false}
            enableZoom={!phone}
            minDistance={3}
            maxDistance={16}
            minPolarAngle={phone ? PHONE_POLAR : 0}
            maxPolarAngle={phone ? PHONE_POLAR : Math.PI / 2.05}
          />
        </Canvas>
        <LoadingPoster image={poster} show={!ready} progress={bytes.total ? bytes.loaded / bytes.total : null} fit="contain" />
      </div>
    </ViewerBoundary>
  )
}