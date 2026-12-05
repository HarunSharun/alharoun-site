import { useState } from 'react'

// Shown instead of a 3D car whose file couldn't be loaded (e.g. a weak mobile connection): the same
// still picture as the loading placeholder, filling the 3D area, with a small "Tap to retry" button.
// No error message is shown to the visitor; the error itself is logged to the console by the caller.
//   image    the loading picture (optional: without one, only the background and the button show)
//   fit      'cover' or 'contain', as for the loading picture
//   plain    no background of its own (the home page hero, where the 3D floats on the page)
//   onRetry  tries loading the 3D again
export default function ModelFallback({ image, fit = 'cover', plain = false, onRetry }) {
  const [imageOk, setImageOk] = useState(true)
  return (
    <div className={`loading-poster model-fallback ${plain ? 'is-plain' : ''}`}>
      {image && imageOk && (
        <img
          className={`loading-poster-img is-${fit}`}
          src={image}
          alt=""
          style={{ objectFit: fit }}
          decoding="async"
          onError={() => setImageOk(false)}
        />
      )}
      <button type="button" className="model-retry" onClick={onRetry}>
        Tap to retry
      </button>
    </div>
  )
}
