import { useRef, useState } from 'react'
import { CAR_SHOT, makeBuildImage } from './buildImage.js'

// "Share your build" and "Save image" (Build page). Both make a picture of the configured car with its
// options and total (the picture itself carries the list, the total and the web address).
// Share opens the device's share sheet with only that picture attached: no caption, title or link.
// If the device can't share files, it downloads the picture instead. Save image always downloads it.
// captureRef: CarModel3D's captureRef (renders the car as configured right now).
// buildKey: changes whenever the build changes, so the picture is only re-made when needed.
const FILE_NAME = 'al-haroun-g63-build.jpg'

function download(file) {
  const url = URL.createObjectURL(file)
  const a = document.createElement('a')
  a.href = url
  a.download = FILE_NAME
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10000)
}

export default function ShareBuildImage({ captureRef, items, total, buildKey }) {
  const cache = useRef({ key: null, file: null })
  const [busy, setBusy] = useState(null) // 'share' | 'save' | null
  const [error, setError] = useState(false)

  async function picture() {
    if (cache.current.key === buildKey && cache.current.file) return cache.current.file
    const carUrl = captureRef?.current?.(CAR_SHOT.width, CAR_SHOT.height) ?? null
    const blob = await makeBuildImage({ items, total, carUrl })
    if (!blob) throw new Error('no image')
    const file = new File([blob], FILE_NAME, { type: 'image/jpeg' })
    cache.current = { key: buildKey, file }
    return file
  }

  async function run(action) {
    setBusy(action)
    setError(false)
    try {
      const file = await picture()
      const canShareFile =
        action === 'share' && typeof navigator.share === 'function' && navigator.canShare?.({ files: [file] })
      if (!canShareFile) {
        download(file)
        return
      }
      try {
        await navigator.share({ files: [file] })
      } catch (e) {
        // Closed the share sheet: nothing to do. Any other refusal (e.g. the browser wants a fresh tap
        // after the picture took a moment to make): download it instead.
        if (e?.name !== 'AbortError') download(file)
      }
    } catch {
      setError(true)
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="share-build">
      <div className="share-build-row">
        <button type="button" className="btn share-build-btn" onClick={() => run('share')} disabled={!!busy}>
          {busy === 'share' ? 'Making your picture…' : 'Share your build'}
        </button>
        <button type="button" className="btn btn-ghost share-build-btn" onClick={() => run('save')} disabled={!!busy}>
          {busy === 'save' ? 'Saving…' : 'Save image'}
        </button>
      </div>
      {error && <p className="share-build-error">Sorry, the picture could not be made. Please try again.</p>}
    </div>
  )
}
