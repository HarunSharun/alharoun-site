export const WHATSAPP_NUMBER = '2348110594240'

export function whatsappLink(message) {
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`
}

export function shareLink(message) {
  return `https://wa.me/?text=${encodeURIComponent(message)}`
}
// The website address printed on shared pictures (e.g. the Build page's "Share your build" image).
// Change it here when the site moves to its own domain.
export const SITE_ADDRESS = 'alharoun-site.vercel.app'

// Contact details shown in the Contact section and footer.
// Fill in the empty ones; the site shows a polite fallback until you do.
export const CONTACT = {
  phone: '+234 811 059 4240', // shown as text; also used for the "call" link
  address: '', // e.g. 'Plot 12, Aminu Kano Crescent, Wuse 2, Abuja'
}

export const SOCIALS = [
  { id: 'instagram', label: 'Instagram', url: 'https://www.instagram.com/alhar0un' },
  { id: 'tiktok', label: 'TikTok', url: 'https://www.tiktok.com/@alharoun_mb' },
  { id: 'x', label: 'X', url: 'https://x.com/alharoun_mb' },
]

export const telLink = (phone) => `tel:${phone.replace(/[^\d+]/g, '')}`

// Build page prices are stored in US dollars (src/data/g63-options.js) and shown in naira.
// Update this one number when the exchange rate moves.
export const USD_TO_NGN = 1370

export const usdToNgn = (usd) => Math.round(usd * USD_TO_NGN)
export const formatNgn = (usd) => `₦${usdToNgn(usd).toLocaleString('en-NG')}`
