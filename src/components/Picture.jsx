import { useState } from 'react'

// Photos uploaded on the admin page live in Supabase storage at full size (1600 px wide, about
// 0.5 MB each). On the live site (Netlify), cards and the car details ask Netlify's image service
// for a smaller copy at the size the screen needs, as WebP or AVIF; it makes each copy once and
// caches it. The originals are never changed. netlify.toml lists the Supabase address this is
// allowed for. During development (npm run dev) there is no image service, so the originals show.
const STORAGE_PHOTO = /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/public\/car-photos\//
const RESIZE = import.meta.env.PROD
const WIDTHS = [480, 800, 1200, 1600]
const resized = (src, w) => `/.netlify/images?url=${encodeURIComponent(src)}&w=${w}&q=75`

// Lazy-loaded photo that uses the .webp copy (made by `npm run images`) when one exists,
// and quietly falls back to the original .jpg/.png if it doesn't.
// sizes: how wide the photo shows on screen, so the browser can pick the smallest copy that is
// sharp enough (only used for uploaded car photos).
export default function Picture({ src, alt, className, eager = false, sizes = '100vw', ...rest }) {
  const [noWebp, setNoWebp] = useState(false)
  const [noResize, setNoResize] = useState(false)
  // Only the site's own photos (/cars/…) have .webp copies.
  const local = src.startsWith('/') && !src.startsWith('//')
  const webp = local && /\.(jpe?g|png)$/i.test(src) ? src.replace(/\.(jpe?g|png)$/i, '.webp') : null
  const useWebp = webp && !noWebp
  // Uploaded photos: smaller copies from the image service; the original if that ever fails.
  const useResize = RESIZE && !noResize && STORAGE_PHOTO.test(src)

  const img = (
    <img
      src={useResize ? resized(src, 800) : src}
      srcSet={useResize ? WIDTHS.map((w) => `${resized(src, w)} ${w}w`).join(', ') : undefined}
      sizes={useResize ? sizes : undefined}
      alt={alt}
      className={className}
      loading={eager ? 'eager' : 'lazy'}
      decoding="async"
      onError={useResize ? () => setNoResize(true) : useWebp ? () => setNoWebp(true) : undefined}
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
