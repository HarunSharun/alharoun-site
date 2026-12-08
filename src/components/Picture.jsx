import { useState } from 'react'

// Lazy-loaded photo that uses the .webp copy (made by `npm run images`) when one exists,
// and quietly falls back to the original .jpg/.png if it doesn't.
export default function Picture({ src, alt, className, eager = false, ...rest }) {
  const [noWebp, setNoWebp] = useState(false)
  // Only the site's own photos (/cars/…) have .webp copies; photos from elsewhere
  // (e.g. uploaded on the admin page) are used as they are.
  const local = src.startsWith('/') && !src.startsWith('//')
  const webp = local && /\.(jpe?g|png)$/i.test(src) ? src.replace(/\.(jpe?g|png)$/i, '.webp') : null
  const useWebp = webp && !noWebp

  const img = (
    <img
      src={src}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={useWebp ? () => setNoWebp(true) : undefined}
      {...rest}
    />
  )

  if (!useWebp) return img
  return (
    <picture>
      <source type="image/webp" srcSet={webp} />
      {img}
    </picture>
  )
}
