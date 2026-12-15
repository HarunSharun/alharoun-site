import { lazy, Suspense, useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import useIsPhone from '../components/useIsPhone.js'
import LoadingPoster from '../components/LoadingPoster.jsx'
import ShareBuildImage from '../components/ShareBuildImage.jsx'
import ConfigIcon from '../components/ConfigIcons.jsx'
import OptionGroup, { OptionPicture } from '../components/BuildOptions.jsx'
import { useBuild } from '../store.js'
import { BASE_PRICE, CATEGORIES, MODEL } from '../data/g63-options.js'
import {
  decodeSelection,
  encodeSelection,
  includedBy,
  includedOptions,
  isSelected,
  priceText,
  selectedOptions,
  swatchColor,
  totalUsd,
} from '../configurator.js'
import { formatNgn } from '../config.js'

// Build page: a Mercedes-AMG G 63 configurator. Options, prices and 3D part names are in
// src/data/g63-options.js; the exchange rate is USD_TO_NGN in src/config.js.

// The scene is in real metres: the car at its real size (MODEL.metresPerUnit) on the HDRI's ground.
// Camera direction: a front three-quarter view from about eye level (low, like a photographer
// standing next to the car), close to where the HDRI photo was taken, which is where a projected
// HDRI looks most real. Its distance is set automatically so the whole car fits the stage at any
// screen shape (FRAME_RADIUS, metres: half the car's size plus a margin).
const CAMERA = [5.4, 0.9, 6.6]
const FRAME_RADIUS = 2.7
// Daytime plaza HDRI (Poly Haven, 4K): lights the car, reflects in it, and surrounds it with a real
// flat floor at the tyres. HDRI_GROUND, metres: captureHeight = how high the HDRI camera stood
// (sets the photo's scale against the car; a typical tripod height, as the real value isn't known),
// radius = how far the flat floor reaches before curving up into the sky.
// Open spaces (plazas, car parks, roads) suit this; rooms and terraces bend when the camera moves.
const HDRI_GROUND = { captureHeight: 1.7, radius: 25 }

// The 3D viewer (and three.js with it) is a separate download, started only after the page itself has
// loaded, so the still picture shows first (see useStart3DAfterLoad).
const CarModel3D = lazy(() => import('../components/CarModel3D.jsx'))
const POSTER = '/build/g63-loading.jpg'

// Which files the 3D uses. Pick one with /build?assets=old (or new, ultra) to compare; the default is
// DEFAULT_ASSETS. All of them are made from public/hdri/hdri.hdr and public/models/g63.glb by
// scripts/make-hdri-assets.mjs and scripts/optimize-g63.mjs.
//   environment   HDRI for the lighting and reflections
//   background    sharp, already tone-mapped picture of the same HDRI shown around the car (optional;
//                 without it the HDRI itself is shown)
const ASSETS = {
  // The original files (about 34 MB).
  old: { environment: '/hdri/hdri.hdr', model: MODEL.originalUrl },
  // 2K HDRI for lighting + 4K WebP background + smaller car (about 10 MB).
  new: { environment: '/hdri/hdri-2k.hdr', background: '/hdri/hdri-bg-4k.webp', model: MODEL.url },
  // One 4K Ultra HDR JPG (picture + gain map) for both lighting and background + smaller car (about 6 MB).
  ultra: { environment: '/hdri/hdri-ultrahdr.jpg', model: MODEL.url },
}
const DEFAULT_ASSETS = 'new'
const assetChoice = () => {
  const name = new URLSearchParams(window.location.search).get('assets')
  return ASSETS[name] ? name : DEFAULT_ASSETS
}

// The still picture of the car with the small "Loading your car…" box, shown until the 3D viewer's
// code has arrived. It is the same picture and box CarModel3D shows while its files load, so the
// hand-over is seamless, and the 3D then fades in over it.
function StagePoster() {
  return <LoadingPoster image={POSTER} show />
}

// false until the still picture has arrived and the page has loaded, plus a moment for the browser to
// paint; then true, which mounts the 3D viewer and starts its downloads. (The Build page is its own
// download, so the window's load event alone can fire before the picture has even been asked for.)
function useStart3DAfterLoad() {
  const [start, setStart] = useState(false)
  useEffect(() => {
    let cancelled = false
    let idle = null
    let timer = null
    // Same address as the picture on screen, so this shares its download instead of repeating it.
    const picture = new Image()
    picture.src = POSTER
    const pageLoaded = new Promise((resolve) => {
      if (document.readyState === 'complete') resolve()
      else window.addEventListener('load', resolve, { once: true })
    })
    // A picture that fails to load must not hold the 3D back.
    Promise.all([picture.decode().catch(() => {}), pageLoaded]).then(() => {
      if (cancelled) return
      // Wait for a quiet moment (at most half a second) so the picture is painted first.
      if (window.requestIdleCallback) idle = window.requestIdleCallback(() => setStart(true), { timeout: 500 })
      else timer = setTimeout(() => setStart(true), 50)
    })
    return () => {
      cancelled = true
      if (idle != null) window.cancelIdleCallback(idle)
      if (timer != null) clearTimeout(timer)
    }
  }, [])
  return start
}

// Small picture for the summary list: the option's picture, colour sample or icon.
function Thumb({ option, bodyColor }) {
  if (option.image) return <img className="cfg-thumb cfg-thumb-pic" src={option.image} alt="" width="28" height="28" />
  if (option.picture) return <OptionPicture option={option} className="cfg-thumb" />

  if (option.swatch) return <span className="cfg-thumb cfg-swatch" style={{ background: swatchColor(option, bodyColor) }} />
  return (
    <span className="cfg-thumb cfg-icon">
      <ConfigIcon name={option.icon} width={18} height={18} />
    </span>
  )
}

// How the total is built: the base price, each chosen option, then the total. A package's included
// options are listed under it, with no price (they add nothing to the total).
function Summary({ items, bodyColor, total }) {
  const count = items.reduce((n, o) => n + 1 + includedOptions(o).length, 0)
  return (
    <details className="cfg-summary">
      <summary>
        <span>Your build</span>
        <span className="muted">{count} options</span>
      </summary>
      <ul>
        <li className="cfg-summary-base">
          <span className="cfg-thumb cfg-icon" aria-hidden="true">
            <ConfigIcon name="package" width={18} height={18} />
          </span>
          <span className="cfg-summary-name">
            <span className="cfg-summary-cat">Car</span>
            {BASE_PRICE.name}
          </span>
          <span className="cfg-summary-price">{formatNgn(BASE_PRICE.priceUsd)}</span>
        </li>
        {items.flatMap((o) => [
          <li key={o.id}>
            <Thumb option={o} bodyColor={bodyColor} />
            <span className="cfg-summary-name">
              <span className="cfg-summary-cat">{o.group.category.label}</span>
              {o.name}
            </span>
            <span className="cfg-summary-price">{priceText(o.priceUsd)}</span>
          </li>,
          ...includedOptions(o).map((inc) => (
            <li key={`${o.id}:${inc.id}`} className="cfg-summary-included">
              <Thumb option={inc} bodyColor={bodyColor} />
              <span className="cfg-summary-name">
                <span className="cfg-summary-cat">Included in {o.name}</span>
                {inc.name}
              </span>
              <span className="cfg-summary-price" />
            </li>
          )),
        ])}
        <li className="cfg-summary-total">
          <span className="cfg-summary-name">Total</span>
          <span className="cfg-summary-price">{formatNgn(total)}</span>
        </li>
      </ul>
    </details>
  )
}

// Phones: the car fills the screen and the options float over its lower part in a see-through layer
// (see .cfg-layer in index.css).
const subscribeResize = (cb) => {
  window.addEventListener('resize', cb)
  return () => window.removeEventListener('resize', cb)
}
const useViewportHeight = () => useSyncExternalStore(subscribeResize, () => window.innerHeight, () => 800)

// The layer's three resting heights: a thin bar (handle and tabs: the whole car shows), the middle,
// and high (about 60% of the screen) for more room.
const LAYER_BAR = 76
const layerHeights = (vh) => ({ bar: LAYER_BAR, mid: Math.round(vh * 0.42), full: Math.round(vh * 0.6) })
const LAYER_ORDER = ['bar', 'mid', 'full']

// Drag the layer's handle: it follows the finger and, on release, settles at the nearest resting
// height (a clear flick always moves at least one step that way). A tap, Enter or Space toggles
// between the thin bar and the middle.
function useLayerDrag(position, setPosition, heights) {
  const start = useRef(null)
  const dragged = useRef(false)
  const [offset, setOffset] = useState(null)
  const settle = (dy) => {
    const h = heights[position] - dy
    let next = LAYER_ORDER.reduce((best, k) => (Math.abs(heights[k] - h) < Math.abs(heights[best] - h) ? k : best))
    const i = LAYER_ORDER.indexOf(position)
    if (next === position && dy < -40) next = LAYER_ORDER[Math.min(i + 1, 2)]
    if (next === position && dy > 40) next = LAYER_ORDER[Math.max(i - 1, 0)]
    setPosition(next)
  }
  return {
    offset,
    handle: {
      onPointerDown: (e) => {
        start.current = e.clientY
        dragged.current = false
        e.currentTarget.setPointerCapture(e.pointerId)
      },
      onPointerMove: (e) => {
        if (start.current == null) return
        const dy = e.clientY - start.current
        if (Math.abs(dy) > 6) dragged.current = true
        if (dragged.current) setOffset(dy)
      },
      onPointerUp: (e) => {
        if (start.current == null) return
        const dy = e.clientY - start.current
        start.current = null
        setOffset(null)
        if (dragged.current) settle(dy)
      },
      onPointerCancel: () => {
        start.current = null
        setOffset(null)
      },
      // A drag ends with a click event too; only a real tap (or the keyboard) toggles.
      onClick: () => {
        if (dragged.current) {
          dragged.current = false
          return
        }
        setPosition(position === 'bar' ? 'mid' : 'bar')
      },
    },
  }
}

export default function Builder() {
  const selected = useBuild((s) => s.selected)
  const toggle = useBuild((s) => s.toggle)
  const setSelected = useBuild((s) => s.setSelected)
  const [tab, setTab] = useState(CATEGORIES[0].id)
  // Phones: where the options layer rests (bar, mid or full). Kept while switching tabs.
  const [layerPos, setLayerPos] = useState('mid')
  const [copied, setCopied] = useState(false)
  const [bounceKey, setBounceKey] = useState(0) // +1 = play the suspension bounce
  // Camera view (a key of MODEL.views); n changes on every request so the same view can be
  // flown to again (e.g. "Reset view" after the visitor has orbited by hand).
  const [view, setView] = useState({ name: 'overview', n: 0 })
  const showView = (name) => setView((v) => ({ name: MODEL.views[name] ? name : 'overview', n: v.n + 1 }))
  const uid = useId()
  const isPhone = useIsPhone()
  const captureRef = useRef(null) // renders the configured car for the "Share your build" picture
  const [assets] = useState(() => ASSETS[assetChoice()])
  // false: the still picture with a loading box; true: the 3D viewer (which loads, then fades in).
  const show3D = useStart3DAfterLoad()
  const vh = useViewportHeight()
  const heights = layerHeights(vh)
  const layerDrag = useLayerDrag(layerPos, setLayerPos, heights)
  const layerHeight =
    layerDrag.offset == null
      ? heights[layerPos]
      : Math.min(Math.max(heights[layerPos] - layerDrag.offset, LAYER_BAR), Math.round(vh * 0.85))

  // A shared build link (/build?o=...) loads that build.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get('o')
    if (shared) setSelected(decodeSelection(shared))
  }, [setSelected])

  const items = selectedOptions(selected)
  const total = totalUsd(selected)
  const included = includedBy(selected) // option id -> the chosen package that includes it
  // Option ids are plain letters, digits and hyphens, so the link stays readable unencoded.
  const shareUrl = `${window.location.origin}/build?o=${encodeSelection(selected)}`
  const category = CATEGORIES.find((c) => c.id === tab)
  // The chosen paint, for "body colour" samples.
  const bodyColor = items.find((o) => o.group.id === 'paint')?.swatch

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      // clipboard blocked, ignore
    }
  }

  const chooseTab = (id) => {
    setTab(id)
    showView(CATEGORIES.find((c) => c.id === id).view)
  }

  // Picking an option shows that part: the option's view, else its group's, else its tab's.
  const pick = (option, group) => {
    // Turning on an option with `bounce` (Active Ride Control) makes the car bounce once.
    if (option.bounce && !isSelected(selected, option.id)) setBounceKey((k) => k + 1)
    toggle(option.id)
    showView(option.view ?? group.view ?? category.view)
  }

  // Pieces of the options panel, arranged differently on phones and on larger screens (below).
  const tabs = (
    <div className="cfg-tabs" role="tablist" aria-label="Option categories">
      {CATEGORIES.map((c) => (
        <button
          key={c.id}
          type="button"
          role="tab"
          id={`${uid}-tab-${c.id}`}
          aria-selected={c.id === tab}
          aria-controls={`${uid}-panel`}
          className="cfg-tab"
          onClick={() => chooseTab(c.id)}
        >
          {c.label}
        </button>
      ))}
    </div>
  )
  const optionsPanel = (
    <div className="cfg-options" role="tabpanel" id={`${uid}-panel`} aria-labelledby={`${uid}-tab-${tab}`}>
      {category.groups.map((g) => (
        <section key={g.id} className={`cfg-group is-${g.display ?? 'cards'}`}>
          <div className="cfg-group-head">
            <h2 id={`${uid}-group-${g.id}`}>{g.label}</h2>
            <span className="cfg-group-hint">{g.type === 'one' ? 'Choose one' : 'Choose any'}</span>
          </div>
          <OptionGroup
            group={g}
            isOn={(id) => isSelected(selected, id)}
            onPick={(o) => pick(o, g)}
            includedIn={(id) => included.get(id)}
            bodyColor={bodyColor}
            labelId={`${uid}-group-${g.id}`}
          />
        </section>
      ))}
    </div>
  )
  const totalBar = (
    <div className="cfg-bar">
      <div className="cfg-total">
        <span className="cfg-total-label">Total</span>
        <span className="cfg-total-amount" aria-live="polite">
          {formatNgn(total)}
        </span>
      </div>
    </div>
  )
  const note = <p className="cfg-note">Prices are estimates for entertainment. Final quote on WhatsApp.</p>
  // Before the 3D is loaded the picture has the list and total but no car, so it is made again after.
  const shareImage = (
    <ShareBuildImage captureRef={captureRef} items={items} total={total} buildKey={`${encodeSelection(selected)}${show3D ? ':3d' : ''}`} />
  )
  const share = (
    <button type="button" className="cfg-share caption-link link-u" onClick={copyLink}>
      {copied ? 'Link copied' : 'Copy link to this build'}
    </button>
  )

  return (
    <main className={`cfg ${view.name !== 'overview' ? 'is-closeup' : ''}`}>
      <div className="cfg-stage">
        <div className="cfg-stage-head">
          <p className="eyebrow">Build your own</p>
          <h1 className="cfg-title">{MODEL.name}</h1>
        </div>
        {show3D ? (
          // While the viewer's code downloads, the same still picture stays up (no flash).
          <Suspense fallback={<StagePoster />}>
            <CarModel3D
              height="100%"
              url={assets.model}
              captureRef={captureRef}
              // Phones: keep the car in the clear area above the floating options.
              insetBottom={isPhone ? layerHeight : undefined}
              // Still picture of the car shown (and faded out) while the 3D loads.
              poster={POSTER}
              cameraPosition={CAMERA}
              frameRadius={FRAME_RADIUS}
              view={MODEL.views[view.name]}
              viewKey={view.n}
              // Nothing turns by itself: the camera only moves when dragged, or to show a picked part.
              rotate={false}
              environmentFile={assets.environment}
              backgroundFile={assets.background}
              environmentGround={HDRI_GROUND}
              unitScale={MODEL.metresPerUnit}
              mirrors={MODEL.mirrors}
              lookKey={encodeSelection(selected)}
              bounceKey={bounceKey}
            />
          </Suspense>
        ) : (
          <StagePoster />
        )}
        {show3D && (
          <>
            <p className="cfg-hint">Drag to turn · Scroll to zoom</p>
            <button type="button" className="cfg-reset" onClick={() => showView('overview')}>
              Reset view
            </button>
          </>
        )}
      </div>

      {isPhone ? (
        <>
          {/* Phones: a see-through options layer floating over the car. Handle, a slim row of tabs
              that always shows, then the options scrolling inside it. */}
          <aside
            className={`cfg-layer is-${layerPos}${layerDrag.offset != null ? ' is-dragging' : ''}`}
            style={{ height: `calc(${layerHeight}px + env(safe-area-inset-bottom))` }}
            aria-label="Build options"
          >
            <button
              type="button"
              className="cfg-handle"
              aria-expanded={layerPos !== 'bar'}
              aria-controls={`${uid}-panel`}
              aria-label={layerPos === 'bar' ? 'Show options' : 'Hide options'}
              {...layerDrag.handle}
            >
              <span className="cfg-handle-bar" />
            </button>
            {tabs}
            <div className="cfg-layer-scroll">
              {optionsPanel}
              <Summary items={items} bodyColor={bodyColor} total={total} />
              {shareImage}
              {note}
              {share}
            </div>
          </aside>
          {/* The running total, floating just above the layer. */}
          <div className="cfg-pill" style={{ bottom: `calc(${layerHeight + 10}px + env(safe-area-inset-bottom))` }}>
            <span className="cfg-pill-total" aria-live="polite">
              <span className="cfg-pill-label">Total</span> {formatNgn(total)}
            </span>
          </div>
        </>
      ) : (
        <aside className="cfg-panel" aria-label="Build options">
          {tabs}
          {optionsPanel}
          <div className="cfg-footer">
            <Summary items={items} bodyColor={bodyColor} total={total} />
            {totalBar}
            {shareImage}
            {note}
            {share}
          </div>
        </aside>
      )}
    </main>
  )
}
