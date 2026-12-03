import { useSyncExternalStore } from 'react'

// True on phone-sized screens (the same 900px breakpoint as the phone layouts in index.css).
// Updates when the screen is resized or rotated.
const PHONE_QUERY = '(max-width: 900px)'

const subscribe = (cb) => {
  const mq = window.matchMedia(PHONE_QUERY)
  mq.addEventListener('change', cb)
  return () => mq.removeEventListener('change', cb)
}

export default function useIsPhone() {
  return useSyncExternalStore(subscribe, () => window.matchMedia(PHONE_QUERY).matches, () => false)
}
