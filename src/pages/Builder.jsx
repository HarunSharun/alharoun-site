import { useEffect, useId, useState } from 'react'
import CarModel3D from '../components/CarModel3D.jsx'
import ConfigIcon from '../components/ConfigIcons.jsx'
import OptionGroup from '../components/BuildOptions.jsx'
import { useBuild } from '../store.js'
import { BASE_PRICE, CATEGORIES, MODEL } from '../data/g63-options.js'
import {
  decodeSelection,
  encodeSelection,
  isSelected,
  optionsUsd,
  priceText,
  selectedOptions,
  swatchColor,
  totalUsd,
} from '../configurator.js'
import { formatNgn, whatsappLink } from '../config.js'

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
const HDRI = '/hdri/hdri.hdr'
const HDRI_GROUND = { captureHeight: 1.7, radius: 25 }

// Small picture for the summary list: the option's picture, colour sample or icon.
function Thumb({ option, bodyColor }) {
  if (option.image) return <img className="cfg-thumb cfg-thumb-pic" src={option.image} alt="" width="28" height="28" />
  if (option.swatch) return <span className="cfg-thumb cfg-swatch" style={{ background: swatchColor(option, bodyColor) }} />
  return (
    <span className="cfg-thumb cfg-icon">
      <ConfigIcon name={option.icon} width={18} height={18} />
    </span>
  )
}

// How the total is built: the base price, each chosen option, then the total.
function Summary({ items, bodyColor, total }) {
  return (
    <details className="cfg-summary">
      <summary>
        <span>Your build</span>
        <span className="muted">{items.length} options</span>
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
        {items.map((o) => (
          <li key={o.id}>
            <Thumb option={o} bodyColor={bodyColor} />
            <span className="cfg-summary-name">
              <span className="cfg-summary-cat">{o.group.category.label}</span>
              {o.name}
            </span>
            <span className="cfg-summary-price">{priceText(o.priceUsd)}</span>
          </li>
        ))}
        <li className="cfg-summary-total">
          <span className="cfg-summary-name">Total</span>
          <span className="cfg-summary-price">{formatNgn(total)}</span>
        </li>
      </ul>
    </details>
  )
}

// The full spec for WhatsApp, one line per category.
function buildMessage(items, options, total, link) {
  const lines = CATEGORIES.map((c) => {
    const chosen = items.filter((o) => o.group.category.id === c.id)
    const text = chosen.length ? chosen.map((o) => `${o.name} (${priceText(o.priceUsd)})`).join(', ') : 'none'
    return `${c.label}: ${text}`
  })
  return [
    `Hi Al Haroun, I'd like a quote for this ${MODEL.name} build:`,
    '',
    `${BASE_PRICE.name}: ${formatNgn(BASE_PRICE.priceUsd)}`,
    ...lines,
    '',
    `Options: ${formatNgn(options)}`,
    `Total on the site: ${formatNgn(total)} (estimate)`,
    `My build: ${link}`,
  ].join('\n')
}

export default function Builder() {
  const selected = useBuild((s) => s.selected)
  const toggle = useBuild((s) => s.toggle)
  const setSelected = useBuild((s) => s.setSelected)
  const [tab, setTab] = useState(CATEGORIES[0].id)
  const [sheetOpen, setSheetOpen] = useState(false) // phones: options bottom sheet
  const [copied, setCopied] = useState(false)
  // Camera view (a key of MODEL.views); n changes on every request so the same view can be
  // flown to again (e.g. "Reset view" after the visitor has orbited by hand).
  const [view, setView] = useState({ name: 'overview', n: 0 })
  const showView = (name) => setView((v) => ({ name: MODEL.views[name] ? name : 'overview', n: v.n + 1 }))
  const uid = useId()

  // A shared build link (/build?o=...) loads that build.
  useEffect(() => {
    const shared = new URLSearchParams(window.location.search).get('o')
    if (shared) setSelected(decodeSelection(shared))
  }, [setSelected])

  const items = selectedOptions(selected)
  const options = optionsUsd(selected)
  const total = totalUsd(selected)
  // Option ids are plain letters, digits and hyphens, so the link stays readable unencoded.
  const shareUrl = `${window.location.origin}/build?o=${encodeSelection(selected)}`
  const message = buildMessage(items, options, total, shareUrl)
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
    setSheetOpen(true)
    showView(CATEGORIES.find((c) => c.id === id).view)
  }

  // Picking an option shows that part: the option's view, else its group's, else its tab's.
  const pick = (option, group) => {
    toggle(option.id)
    showView(option.view ?? group.view ?? category.view)
  }

  return (
    <main className={`cfg ${sheetOpen ? 'is-sheet-open' : ''} ${view.name !== 'overview' ? 'is-closeup' : ''}`}>
      <div className="cfg-stage">
        <div className="cfg-stage-head">
          <p className="eyebrow">Build your own</p>
          <h1 className="cfg-title">{MODEL.name}</h1>
        </div>
        <CarModel3D
          height="100%"
          cameraPosition={CAMERA}
          frameRadius={FRAME_RADIUS}
          view={MODEL.views[view.name]}
          viewKey={view.n}
          // Nothing turns by itself: the camera only moves when dragged, or to show a picked part.
          rotate={false}
          environmentFile={HDRI}
          environmentGround={HDRI_GROUND}
          unitScale={MODEL.metresPerUnit}
          mirrors={MODEL.mirrors}
          lookKey={encodeSelection(selected)}
        />
        <p className="cfg-hint">Drag to turn · Scroll to zoom</p>
        <button type="button" className="cfg-reset" onClick={() => showView('overview')}>
          Reset view
        </button>
      </div>

      <aside className="cfg-panel" aria-label="Build options">
        <button
          type="button"
          className="cfg-handle"
          aria-expanded={sheetOpen}
          aria-controls={`${uid}-panel`}
          onClick={() => setSheetOpen((o) => !o)}
        >
          <span className="cfg-handle-bar" />
          <span>{sheetOpen ? 'Hide options' : 'Choose options'}</span>
        </button>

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
                bodyColor={bodyColor}
                labelId={`${uid}-group-${g.id}`}
              />
            </section>
          ))}
        </div>

        <div className="cfg-footer">
          <Summary items={items} bodyColor={bodyColor} total={total} />
          <div className="cfg-bar">
            <div className="cfg-total">
              <span className="cfg-total-label">Total</span>
              <span className="cfg-total-amount" aria-live="polite">
                {formatNgn(total)}
              </span>
            </div>
            <a className="btn" href={whatsappLink(message)}>
              Send on WhatsApp
            </a>
          </div>
          <p className="cfg-note">Prices are estimates for entertainment. Final quote on WhatsApp.</p>
          <button type="button" className="cfg-share caption-link link-u" onClick={copyLink}>
            {copied ? 'Link copied' : 'Copy link to this build'}
          </button>
        </div>
      </aside>
    </main>
  )
}
