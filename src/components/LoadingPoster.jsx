import { useEffect, useState } from 'react'

// Covers a 3D viewer while it loads: a still picture of the car on the same background, a short
// message and a slim progress bar. When `show` turns false it fades out, then removes itself.
//   image     picture to show (falls back to just the background if it can't load)
//   progress  0..1, or null when the amount isn't known yet (the bar then pulses gently)
//   fit       'cover' (fill the area, may crop the edges) or 'contain' (whole picture, may leave bands)
const FADE_MS = 600

export default function LoadingPoster({ image, show, progress = null, fit = 'cover', label = 'Loading your car…' }) {
  // gone: the fade-out has finished, so nothing is rendered. Reset if loading starts again.
  const [gone, setGone] = useState(!show)
  const [imageOk, setImageOk] = useState(true)
  if (show && gone) setGone(false)

  useEffect(() => {
    if (show) return
    const t = setTimeout(() => setGone(true), FADE_MS)
    return () => clearTimeout(t)
  }, [show])

  if (gone) return null
  // Nothing downloaded yet counts as unknown, so the bar shows a moving segment instead of an empty track.
  const pct = progress == null || progress <= 0 ? null : Math.min(1, progress)

  return (
    <div className={`loading-poster ${show ? '' : 'is-done'}`} role="status" aria-live="polite" aria-busy={show}>
      {image && imageOk && (
        <img
          className={`loading-poster-img is-${fit}`}
          src={image}
          alt=""
          style={{ objectFit: fit }}
          decoding="async"
          fetchPriority="high"
          onError={() => setImageOk(false)}
        />
      )}
      <div className="loading-poster-info">
        <p className="loading-poster-label">
          {label}
          {pct != null && <span className="loading-poster-pct"> {Math.round(pct * 100)}%</span>}
        </p>
        <div
          className={`loading-poster-bar ${pct == null ? 'is-unknown' : ''}`}
          role="progressbar"
          aria-label="Loading the 3D car"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={pct == null ? undefined : Math.round(pct * 100)}
        >
          <span style={pct == null ? undefined : { transform: `scaleX(${pct})` }} />
        </div>
      </div>
    </div>
  )
}
