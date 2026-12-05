import '../gltfSetup.js'
import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useGLTF, ContactShadows, Environment, Lightformer, useProgress } from '@react-three/drei'
import useBuildLook, { BUILD_MODEL_URL } from './useBuildLook.js'
import ModelFallback from './ModelFallback.jsx'
import { SHOWCASE, SHOWCASE_SECONDS } from '../data/showcase.js'

// "Lights down, lights up" between cars (see .showcase-dim in index.css; keep the times in sync):
// the overlay fades in over DIM_MS, the cars are swapped while it covers them, and once the new car
// has been drawn it fades out again over REVEAL_MS. The car name fades out with the dim and back in after.
const DIM_MS = 500
const REVEAL_MS = 700
const PREPARE_LEAD_MS = 3000 // the next car is fully prepared at least this long before its transition

// Turntable: one group that every car sits on. It turns at a constant speed and is never reset,
// so the angle carries straight on from one car to the next.
const SPIN_SPEED = ((2 * Math.PI) / 60) * 1.2 // radians per second: one turn every 50 s
const MAX_STEP = 0.1 // seconds; caps a frame's step so coming back from a hidden tab doesn't jump

// Car size and ground. Every car is scaled so its length spans FIT of the canvas width (the
// G-Wagon's size), and stands with its wheels GROUND car-lengths below the centre of the view
// (where the G-Wagon stood before: 0.2 of its height, which is 0.424 of its length).
const FIT = 0.82
const GROUND = 0.085

// Free a model's memory: geometry, materials and textures, then drop it from the loader cache.
// (If it comes round again in the loop it is fetched from the browser cache and rebuilt.)
function disposeModel(scene, url) {
  scene.traverse((obj) => {
    obj.geometry?.dispose()
    ;[].concat(obj.material ?? []).forEach((m) => {
      Object.values(m).forEach((v) => v?.isTexture && v.dispose())
      m.dispose()
    })
  })
  useGLTF.clear(url)
}

const prefersReducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// One car. `role` is 'current' or 'incoming'. Only the current car is in the scene: the incoming one
// is loaded and prepared (shaders compiled, textures uploaded) without being added, ready to be
// swapped in while the overlay covers the stage.
function ShowcaseCar({ car, role, onReady, onPrepared, onShown }) {
  const { scene } = useGLTF(car.model)
  // Paint, wheels and spoiler from the Builder, as before.
  const isBuildModel = car.model === BUILD_MODEL_URL

  // Our own copy of the model: the cached scene is shared with the Builder (which scales it),
  // and two showcase entries may use the same file.
  const { root, size, center, bottom } = useMemo(() => {
    const root = scene.clone(true)
    root.position.set(0, 0, 0)
    root.rotation.set(0, 0, 0)
    root.scale.set(1, 1, 1) // the Builder may have scaled the cached scene
    root.traverse((obj) => {
      if (obj.isMesh) obj.castShadow = true
    })
    root.updateMatrixWorld(true)
    const box = new THREE.Box3().setFromObject(root)
    return {
      root,
      size: box.getSize(new THREE.Vector3()),
      center: box.getCenter(new THREE.Vector3()),
      bottom: box.min.y,
    }
  }, [scene])
  useBuildLook(root, isBuildModel)

  // Tell the parent the model is loaded (so it can be freed later, and the loading % can go).
  useEffect(() => {
    onReady(scene)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene])

  // Incoming car: compile its shaders against the real scene's lights and environment (without
  // adding it to the scene) and upload its textures, so swapping it in costs nothing.
  const getThree = useThree((s) => s.get)
  useEffect(() => {
    if (role !== 'incoming') return
    const { gl, scene: world, camera } = getThree()
    gl.compile(root, camera, world)
    root.traverse((obj) => {
      ;[].concat(obj.material ?? []).forEach((m) => {
        Object.values(m).forEach((v) => v?.isTexture && gl.initTexture(v))
      })
    })
    onPrepared()
    // Once per car: it is prepared when it arrives, and stays prepared after it becomes current.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [root])

  // Normalise: same length as the G-Wagon (times the entry's scale), centred on the turntable,
  // wheels on the turntable's floor.
  const viewportWidth = useThree((s) => s.viewport.width)
  const s = ((viewportWidth * FIT) / Math.max(size.x, size.z)) * (car.scale ?? 1)
  const lift = (car.yOffset ?? 0) * size.y * s

  // Once this car is current, report when a frame with it in has been drawn
  // (the second frame callback runs after the first frame was rendered).
  const framesShown = useRef(0)
  useFrame(() => {
    if (role !== 'current' || framesShown.current >= 2) return
    framesShown.current += 1
    if (framesShown.current === 2) onShown()
  })

  if (role !== 'current') return null
  return (
    // Per-car facing correction, turning about the car's own centre.
    <group rotation-y={THREE.MathUtils.degToRad(car.rotationOffset ?? 0)} position-y={lift}>
      <group scale={s} position={[-center.x * s, -bottom * s, -center.z * s]}>
        <primitive object={root} />
      </group>
    </group>
  )
}

// Every car is a child of this group. Only this group turns; the cars themselves never rotate.
function Turntable({ angleRef, spinning, children }) {
  const ref = useRef(null)
  const viewportWidth = useThree((s) => s.viewport.width)
  const floor = -GROUND * viewportWidth * FIT
  useFrame((_, delta) => {
    if (spinning) angleRef.current += SPIN_SPEED * Math.min(delta, MAX_STEP)
    ref.current.rotation.y = angleRef.current
  })
  return (
    <>
      <group ref={ref} position-y={floor}>
        {children}
      </group>
      <ContactShadows position={[0, floor + 0.01, 0]} opacity={0.45} blur={3.5} far={5} scale={12} resolution={1024} />
    </>
  )
}

// A car whose file can't be loaded (e.g. weak mobile connection) drops out instead of taking down the page.
class CarErrorBoundary extends Component {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error) {
    console.warn('Showcase 3D car could not be loaded:', error)
    this.props.onError()
  }
  render() {
    return this.state.failed ? null : this.props.children
  }
}

// While a car loads: the same message and gold progress bar as the Build and Guess pages.
function LoadingText() {
  const { active, progress } = useProgress()
  if (!active) return null
  const pct = Math.round(progress)
  return (
    <div className="showcase-loading" role="status" aria-live="polite">
      <div className="loading-poster-info">
        <p className="loading-poster-label">
          Loading the car…{pct > 0 && <span className="loading-poster-pct"> {pct}%</span>}
        </p>
        {/* Nothing counted yet: a moving gold segment shows it is working. */}
        <div className={`loading-poster-bar ${pct > 0 ? '' : 'is-unknown'}`} role="progressbar" aria-label="Loading the 3D car" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
          <span style={pct > 0 ? { transform: `scaleX(${progress / 100})` } : undefined} />
        </div>
      </div>
    </div>
  )
}

export default function HeroShowcase() {
  // Reduced motion: one car, no auto-change, no turning. One car in the config: nothing to cycle.
  const [cycling] = useState(() => SHOWCASE.length > 1 && !prefersReducedMotion())
  const [reduceMotion] = useState(prefersReducedMotion)
  const [current, setCurrent] = useState(0) // car on screen
  const [picked, setPicked] = useState(null) // car chosen with a dot (otherwise the next one in the loop)
  const [preparedCar, setPreparedCar] = useState(null) // = incoming once it is loaded, compiled and uploaded
  const [advance, setAdvance] = useState(null) // { to, manual } once a change of car has been asked for
  // 'shown' (normal) → 'dimming' (overlay fading in / covering, cars swapped) → 'revealing' (overlay fading out)
  const [phase, setPhase] = useState('shown')
  const [ready, setReady] = useState({}) // { index: true } once a car is loaded
  const [failed, setFailed] = useState({}) // cars whose file could not be loaded
  const [tries, setTries] = useState({}) // { index: n } retries per car, part of its key
  const [round, setRound] = useState(0) // restarts the progress bar
  const [onScreen, setOnScreen] = useState(true)
  const [tabVisible, setTabVisible] = useState(() => document.visibilityState !== 'hidden')

  const rootRef = useRef(null)
  const scenes = useRef({}) // index -> loaded scene, so it can be disposed later
  const angleRef = useRef(0) // turntable angle (radians); only ever moves on, never resets
  const preparedAtRef = useRef(0) // when the incoming car finished preparing (performance.now())

  const spinning = !reduceMotion
  const running = onScreen && tabVisible
  // The timer only runs while the current car is actually visible.
  const progressPaused = !running || advance !== null || phase !== 'shown' || !ready[current]

  // Next car in the loop, skipping any that failed to load.
  const nextAfter = useCallback(
    (i) => {
      for (let step = 1; step < SHOWCASE.length; step++) {
        const j = (i + step) % SHOWCASE.length
        if (!failed[j]) return j
      }
      return i
    },
    [failed]
  )
  const next = nextAfter(current)
  // The incoming car is loaded and prepared well before its transition: as soon as the current car
  // is fully shown, the next one is staged, a whole showcase period (SHOWCASE_SECONDS) before it is due.
  const autoNext = cycling && ready[current] && phase === 'shown' && next !== current ? next : null
  const incoming = picked ?? advance?.to ?? autoNext

  // Pause when the hero scrolls off-screen or the tab is hidden.
  useEffect(() => {
    const io = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting))
    io.observe(rootRef.current)
    const onVisibility = () => setTabVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      io.disconnect()
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [])

  // Free every model that is no longer current or incoming.
  useEffect(() => {
    for (const key of Object.keys(scenes.current)) {
      const i = Number(key)
      if (i === current || i === incoming) continue
      // Don't throw away a file that the next car (or the incoming one) also uses.
      const url = SHOWCASE[i].model
      const stillUsed = [current, incoming].some((k) => k != null && SHOWCASE[k].model === url)
      if (!stillUsed) disposeModel(scenes.current[i], url)
      delete scenes.current[i]
    }
  }, [current, incoming])

  // Load and prepare a different car from the one already staged (see ShowcaseCar).
  const stage = (i) => {
    setPreparedCar(null)
    setPicked(i)
  }

  useEffect(() => {
    if (preparedCar !== null) preparedAtRef.current = performance.now()
  }, [preparedCar])

  // Lights down once a change has been asked for and the car is prepared. Automatic changes also
  // wait until it has been prepared for at least PREPARE_LEAD_MS; a click on a dot goes straight away.
  useEffect(() => {
    if (!advance || phase !== 'shown' || incoming !== advance.to || preparedCar !== advance.to) return
    const wait = advance.manual ? 0 : Math.max(0, preparedAtRef.current + PREPARE_LEAD_MS - performance.now())
    const t = setTimeout(() => setPhase('dimming'), wait)
    return () => clearTimeout(t)
  }, [advance, phase, incoming, preparedCar])

  // Fully covered: swap the cars. The old one leaves the scene (and is disposed by the effect above),
  // the new one goes in. The overlay stays up until the new car has been drawn (onShown).
  useEffect(() => {
    if (phase !== 'dimming' || !advance) return
    const to = advance.to
    const t = setTimeout(() => {
      setCurrent(to)
      setPicked(null)
      setPreparedCar(null)
      setAdvance(null)
    }, DIM_MS)
    return () => clearTimeout(t)
  }, [phase, advance])

  // Lights up, then bring the name back and restart the timer.
  useEffect(() => {
    if (phase !== 'revealing') return
    const t = setTimeout(() => {
      setPhase('shown')
      setRound((r) => r + 1)
    }, REVEAL_MS)
    return () => clearTimeout(t)
  }, [phase])

  // manual: the visitor clicked a dot (transition as soon as the car is prepared).
  const goTo = (i, manual) => {
    if (phase !== 'shown' || i === current || failed[i]) return
    if (i !== incoming) stage(i)
    setAdvance({ to: i, manual })
  }

  const onReady = (i, scene) => {
    scenes.current[i] = scene
    setReady((r) => ({ ...r, [i]: true }))
  }

  const onPrepared = (i) => {
    if (i === incoming) setPreparedCar(i)
  }

  // The swapped-in car has been drawn under the overlay: lights up.
  const onShown = (i) => {
    if (phase === 'dimming' && !advance && i === current) setPhase('revealing')
  }

  const onError = (i) => {
    setFailed((f) => ({ ...f, [i]: true }))
    if (i === incoming) {
      setPicked(null) // the next working car gets staged instead
      setPreparedCar(null)
    }
    if (advance?.to === i) {
      setAdvance(null)
      setRound((r) => r + 1)
    }
  }

  // "Tap to retry" on a car that failed to load: forget the failed download and load it again.
  const retryCurrent = () => {
    useGLTF.clear(SHOWCASE[current].model)
    setFailed((f) => ({ ...f, [current]: false }))
    setTries((t) => ({ ...t, [current]: (t[current] ?? 0) + 1 }))
  }

  const cars = [current, ...(incoming !== null && incoming !== current ? [incoming] : [])]
  const car = SHOWCASE[current]
  const nameVisible = phase === 'shown'

  return (
    <div ref={rootRef} className="showcase" style={{ '--showcase-ms': `${SHOWCASE_SECONDS * 1000}ms` }}>
      {/* Display only: touching, pressing or dragging the car does nothing (the cars keep turning
          and changing by themselves), and touches pass through so the page scrolls normally. */}
      <div className="showcase-car" style={{ position: 'relative', width: '100%', height: 'var(--hero-car-h)', pointerEvents: 'none' }}>
        <Canvas
          // "percentage" = PCFShadowMap (three removed the soft default; see CarModel3D).
          shadows="percentage"
          frameloop={running ? 'always' : 'never'}
          camera={{ position: [6.5, 2.5, 8], fov: 40 }}
          // Capped pixel ratio: phones (DPR 3) otherwise render a huge buffer and can drop the WebGL context.
          dpr={[1, 1.5]}
          gl={{ alpha: true }}
          // Clear to fully transparent so the page background shows through.
          onCreated={({ gl }) => gl.setClearColor(0x000000, 0)}
          // Pointer input is handled on the wrapper div above.
          style={{ pointerEvents: 'none' }}
        >
          <ambientLight intensity={1.0} />
          <directionalLight
            position={[5, 8, 5]}
            intensity={3.5}
            castShadow
            shadow-mapSize={[1024, 1024]}
            shadow-bias={-0.0005}
            shadow-camera-left={-6}
            shadow-camera-right={6}
            shadow-camera-top={6}
            shadow-camera-bottom={-6}
          />
          <directionalLight position={[-6, 4, -5]} intensity={1.8} />
          <hemisphereLight args={['#ffffff', '#444444', 0.8]} />
          <Environment resolution={256}>
            <Lightformer form="rect" intensity={4} position={[0, 5, -5]} scale={[10, 4, 1]} />
            <Lightformer form="rect" intensity={2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="rect" intensity={2} position={[6, 2, 3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
            <Lightformer form="ring" intensity={2} position={[0, 6, 0]} rotation-x={Math.PI / 2} scale={4} />
          </Environment>

          <Turntable angleRef={angleRef} spinning={spinning}>
            {cars.map((i) => (
              // Each car has its own Suspense, so loading the next one never hides the current one.
              // A retry gives the car a fresh key, so it loads again from scratch.
              <CarErrorBoundary key={`${i}-${tries[i] ?? 0}`} onError={() => onError(i)}>
                <Suspense fallback={null}>
                  <ShowcaseCar
                    car={SHOWCASE[i]}
                    role={i === current ? 'current' : 'incoming'}
                    onReady={(scene) => onReady(i, scene)}
                    onPrepared={() => onPrepared(i)}
                    onShown={() => onShown(i)}
                  />
                </Suspense>
              </CarErrorBoundary>
            ))}
          </Turntable>
        </Canvas>
        <div className={`showcase-dim ${phase === 'dimming' ? 'is-on' : ''}`} aria-hidden="true" />
        {failed[current] ? (
          // No error message: the car's still picture (if it has one) and a "Tap to retry" button.
          <ModelFallback image={car.poster} plain onRetry={retryCurrent} />
        ) : (
          !ready[current] && <LoadingText />
        )}
      </div>

      <div className="showcase-stage">
        <div className={`showcase-slide ${nameVisible ? 'is-visible' : ''}`} aria-hidden={!nameVisible}>
          <div className="showcase-caption">
            <p className="showcase-name">{car.name}</p>
            {car.link && (
              <Link to={car.link} className="link-u caption-link" tabIndex={nameVisible ? undefined : -1}>
                View this car
              </Link>
            )}
          </div>
        </div>
      </div>

      {cycling && (
        <div className="showcase-dots" role="group" aria-label="Choose a car">
          {SHOWCASE.map((c, i) => (
            <button
              key={i}
              type="button"
              className={`showcase-dot ${i === current ? 'is-active' : ''}`}
              aria-label={`Show ${c.name}`}
              aria-current={i === current}
              disabled={failed[i]}
              onClick={() => goTo(i, true)}
            >
              {i === current && (
                <span
                  key={round}
                  className="showcase-fill"
                  style={{ animationPlayState: progressPaused ? 'paused' : 'running' }}
                  // The bar filling up is the timer: when it's full, move to the next car.
                  onAnimationEnd={() => goTo(next, false)}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
