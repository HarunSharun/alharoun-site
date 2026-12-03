import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'

// Phones: page controls float over parts of a 3D view (the Build page's options; the Guess page's
// question bar and answers). insetTop / insetBottom = how many pixels they cover at the top and bottom.
// The picture is shifted so whatever the camera looks at sits in the middle of the clear area between
// them. It glides to a new inset instead of jumping. Place inside a <Canvas>.
export default function ViewShift({ insetTop = 0, insetBottom = 0 }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const invalidate = useThree((s) => s.invalidate)
  const target = (insetBottom - insetTop) / 2
  const current = useRef(target)
  useEffect(() => invalidate(), [target, size, invalidate])
  useFrame(() => {
    const diff = target - current.current
    const stale = !camera.view || camera.view.fullWidth !== size.width || camera.view.fullHeight !== size.height
    if (Math.abs(diff) < 0.25 && !stale) return
    current.current = Math.abs(diff) < 0.25 ? target : current.current + diff * 0.2
    camera.setViewOffset(size.width, size.height, 0, current.current, size.width, size.height)
    camera.updateProjectionMatrix()
    invalidate()
  })
  useEffect(
    () => () => {
      camera.clearViewOffset()
      camera.updateProjectionMatrix()
    },
    [camera]
  )
  return null
}
