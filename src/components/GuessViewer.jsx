import '../gltfSetup.js'
import { Component, Suspense, useEffect, useMemo, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useThree } from '@react-three/fiber'
import { OrbitControls, useGLTF, Center, ContactShadows, Environment, Lightformer, useProgress } from '@react-three/drei'

class ViewerBoundary extends Component {
  state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  render() {
    if (this.state.failed) {
      return (
        <div style={{ height: '100%', display: 'grid', placeItems: 'center', background: 'var(--surface)', color: 'var(--muted)' }}>
          3D model could not load
        </div>
      )
    }
    return this.props.children
  }
}

function Model({ url, onSize }) {
  const { scene } = useGLTF(url)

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
        color: 'var(--muted)',
        fontSize: 13,
        letterSpacing: '0.14em',
        textTransform: 'uppercase',
      }}
      role="status"
    >
      Loading 3D view · {Math.round(progress)}%
    </div>
  )
}

// Frames the car as big as the viewer allows without cutting it off while it turns: the camera stands
// back just far enough for the car's turning circle (a sphere around it) to fill the viewer's width.
// A tall phone screen gets a further camera, a wide desktop one a closer camera. Runs only when the
// viewer or the car changes, so it never fights the visitor's own zoom.
const FOV = 30
const CAR_DIR = new THREE.Vector3(6, 2.5, 7).normalize()
function FitCamera({ carBox }) {
  const { camera, size, controls } = useThree()
  useEffect(() => {
    if (!carBox) return
    const carSize = carBox.getSize(new THREE.Vector3())
    const aspect = size.width / Math.max(1, size.height)
    const halfV = THREE.MathUtils.degToRad(camera.fov / 2)
    const halfH = Math.atan(Math.tan(halfV) * aspect)
    const radius = Math.hypot(carSize.x, carSize.z) / 2 // the car turning seen from above
    const d = (radius * 1.08) / Math.sin(Math.min(halfH, halfV * 1.6))
    const targetY = carBox.min.y + carSize.y * 0.42
    camera.position.copy(CAR_DIR).multiplyScalar(d).add(new THREE.Vector3(0, targetY, 0))
    camera.updateProjectionMatrix()
    if (controls) {
      controls.target.set(0, targetY, 0)
      controls.update()
    } else {
      camera.lookAt(0, targetY, 0)
    }
  }, [camera, size.width, size.height, controls, carBox])
  return null
}

export default function GuessViewer({ url }) {
  const [carBox, setCarBox] = useState(null)
  return (
    <ViewerBoundary key={url}>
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
            <Model url={url} onSize={setCarBox} />
            <ContactShadows position={[0, (carBox?.min.y ?? 0) + 0.01, 0]} opacity={0.9} blur={2.8} far={5} scale={12} resolution={1024} />
          </Suspense>
          <FitCamera carBox={carBox} />
          <OrbitControls
            makeDefault
            autoRotate
            autoRotateSpeed={1.2}
            enablePan={false}
            minDistance={3}
            maxDistance={16}
            maxPolarAngle={Math.PI / 2.05}
          />
        </Canvas>
        <LoadingText />
      </div>
    </ViewerBoundary>
  )
}