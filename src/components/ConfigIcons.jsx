// Small line pictures for Build page options (the `icon` field in src/data/g63-options.js).
// They take the text colour, like the icons in Icons.jsx.

const base = {
  width: 28,
  height: 28,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.4,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
  'aria-hidden': true,
  focusable: false,
}

const PATHS = {
  wheel: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.2" />
      <path d="M12 9.8V4.5M14.1 11.3l5-1.6M13.3 13.8l3.1 4.3M10.7 13.8l-3.1 4.3M9.9 11.3l-5-1.6" />
    </>
  ),
  package: (
    <>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M4 7.5l8 4.5 8-4.5M12 12v9" />
    </>
  ),
  spoiler: (
    <>
      <path d="M3 15h12l3-4h3" />
      <path d="M14 8h7l-1.5 3M15.5 11L14 15" />
      <path d="M3 15v2.5h18V11" />
    </>
  ),
  roof: (
    <>
      <path d="M3 17V11l3-4h12l3 4v6z" />
      <path d="M6 7h12l-1 4H7z" fill="currentColor" fillOpacity="0.35" />
      <path d="M3 17h18" />
    </>
  ),
  star: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 3v9l7.8 4.5M12 12l-7.8 4.5" />
    </>
  ),
  trim: (
    <>
      <rect x="3" y="7" width="18" height="10" rx="1.5" />
      <path d="M6 10c3 0 3 4 6 4s3-4 6-4" />
    </>
  ),
  seat: (
    <>
      <path d="M8 3h5a2 2 0 0 1 2 2v8H8.5A1.5 1.5 0 0 1 7 11.5V4a1 1 0 0 1 1-1z" />
      <path d="M6 13h11a2 2 0 0 1 2 2v2H7a1 1 0 0 1-1-1v-3zM8 17v4M16 17v4" />
      <path d="M9.5 6.5h3.5M9.5 9.5h3.5" />
    </>
  ),
  steering: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="2.5" />
      <path d="M3.5 10.5l6-.8M14.5 9.7l6 .8M12 14.5V21" />
    </>
  ),
  handle: (
    <>
      <path d="M5 5h14" />
      <path d="M8 5v3a4 4 0 0 0 8 0V5" />
      <path d="M10 5v3a2 2 0 0 0 4 0V5" />
    </>
  ),
  belt: (
    <>
      <path d="M6 3l12 18" />
      <path d="M8.5 3L20 20" />
      <rect x="10" y="10" width="5" height="4" rx="0.8" transform="rotate(-34 12.5 12)" />
    </>
  ),
  screen: (
    <>
      <rect x="3" y="4" width="18" height="12" rx="1.5" />
      <path d="M10 8l4 2-4 2z" />
      <path d="M8 20h8M12 16v4" />
    </>
  ),
  speaker: (
    <>
      <rect x="5" y="2.5" width="14" height="19" rx="2" />
      <circle cx="12" cy="14.5" r="3.8" />
      <circle cx="12" cy="14.5" r="1" />
      <circle cx="12" cy="6.5" r="1.4" />
    </>
  ),
  camera: (
    <>
      <rect x="3" y="7" width="13" height="10" rx="1.5" />
      <path d="M16 10.5l5-3v9l-5-3" />
      <circle cx="9.5" cy="12" r="2.5" />
    </>
  ),
  sparkle: (
    <>
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M18.5 15.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" />
    </>
  ),
  mat: (
    <>
      <path d="M6 3h12l-1 18H7z" />
      <path d="M9 7h6M9 11h6M9 15h6" />
    </>
  ),
  gauge: (
    <>
      <path d="M4.5 17a8.5 8.5 0 1 1 15 0" />
      <path d="M12 13l4-4.5" />
      <circle cx="12" cy="13" r="1.2" />
      <path d="M6.5 13h1.5M16 13h1.5M12 7.5V9" />
    </>
  ),
  caliper: (
    <>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="2" />
      <path d="M17 6.5a8 8 0 0 1 2.4 8.5l-3-1a5 5 0 0 0-1.4-5.2z" fill="currentColor" fillOpacity="0.35" />
    </>
  ),
  suspension: (
    <>
      <path d="M12 2.5V5M12 19v2.5M8 5h8M8 19h8" />
      <path d="M9 7l6 1.5-6 1.5 6 1.5-6 1.5 6 1.5-6 1.5 6 1.5" />
    </>
  ),
  shield: (
    <>
      <path d="M12 3l7.5 3v5.5c0 4.6-3.2 8.2-7.5 9.5-4.3-1.3-7.5-4.9-7.5-9.5V6z" />
      <path d="M8.8 12.2l2.2 2.2 4.3-4.6" />
    </>
  ),
}

export default function ConfigIcon({ name, ...props }) {
  return (
    <svg {...base} {...props}>
      {PATHS[name] ?? PATHS.package}
    </svg>
  )
}
