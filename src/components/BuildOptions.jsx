import { useState } from 'react'
import ConfigIcon from './ConfigIcons.jsx'
import { CheckIcon } from './Icons.jsx'
import { priceText, swatchColor } from '../configurator.js'

// The Build page's option groups, each in its own style (a group's `display` in
// src/data/g63-options.js): colour swatches, picture cards, package cards, or switch rows.

const FINISHES = [
  ['solid', 'Solid'],
  ['metallic', 'Metallic'],
  ['matte', 'Matte · MANUFAKTUR magno'],
]

function Tick({ on }) {
  return (
    <span className={`cfg-tick ${on ? 'is-on' : ''}`} aria-hidden="true">
      <CheckIcon width={18} height={18} />
    </span>
  )
}

const choiceProps = (one, on) => (one ? { role: 'radio', 'aria-checked': on } : { 'aria-pressed': on })

// An option's small picture (its `picture`, e.g. /addons/cloth.jpg). While that file doesn't exist
// (or fails to load) a plain placeholder with the option's icon shows instead.
export function OptionPicture({ option, className = '' }) {
  const [failed, setFailed] = useState(false)
  if (option.picture && !failed) {
    return <img className={`cfg-pic ${className}`} src={option.picture} alt="" loading="lazy" decoding="async" onError={() => setFailed(true)} />
  }
  return (
    <span className={`cfg-pic is-placeholder ${className}`} aria-hidden="true">
      {option.icon && <ConfigIcon name={option.icon} width={20} height={20} />}
    </span>
  )
}

// Included in a chosen package: ticked, greyed out, no price, can't be picked on its own.
const includedProps = (pkg) => (pkg ? { 'aria-disabled': true, title: `Included in ${pkg.name}` } : {})

// Large round colour samples, grouped by finish when the options have one. The name and price of the
// hovered (or chosen) colour show underneath.
function Swatches({ group, isOn, onPick, bodyColor, labelId }) {
  const [hovered, setHovered] = useState(null)
  const chosen = group.options.find((o) => isOn(o.id))
  const shown = hovered ?? chosen
  const sections = group.options.some((o) => o.finish)
    ? FINISHES.map(([finish, label]) => ({ label, options: group.options.filter((o) => o.finish === finish) })).filter(
        (s) => s.options.length
      )
    : [{ label: null, options: group.options }]
  return (
    <div className="cfg-swatches" role="radiogroup" aria-labelledby={labelId} onMouseLeave={() => setHovered(null)}>
      {sections.map((section) => (
        <div key={section.label ?? 'all'} className="cfg-swatch-section">
          {section.label && <p className="cfg-swatch-label">{section.label}</p>}
          <div className="cfg-swatch-row">
            {section.options.map((o) => (
              <button
                key={o.id}
                type="button"
                role="radio"
                aria-checked={isOn(o.id)}
                aria-label={`${o.name}, ${priceText(o.priceUsd)}`}
                title={o.name}
                className={`cfg-swatch-btn finish-${o.finish ?? 'solid'} ${isOn(o.id) ? 'is-selected' : ''}`}
                style={{ '--swatch': swatchColor(o, bodyColor) }}
                onClick={() => onPick(o)}
                onMouseEnter={() => setHovered(o)}
                onFocus={() => setHovered(o)}
                onBlur={() => setHovered(null)}
              >
                <span className="cfg-swatch-dot" />
              </button>
            ))}
          </div>
        </div>
      ))}
      <p className="cfg-swatch-caption">
        <span className="cfg-swatch-name">{shown?.name}</span>
        <span className="cfg-swatch-price">{shown ? priceText(shown.priceUsd) : ''}</span>
      </p>
    </div>
  )
}

// Picture cards (wheels): image, name, price, tick.
function Thumbnails({ group, isOn, onPick, labelId }) {
  return (
    <div className="cfg-thumbs" role="radiogroup" aria-labelledby={labelId}>
      {group.options.map((o) => {
        const on = isOn(o.id)
        return (
          <button key={o.id} type="button" className={`cfg-thumb-card ${on ? 'is-selected' : ''}`} onClick={() => onPick(o)} {...choiceProps(true, on)}>
            <span className="cfg-thumb-img">
              <img src={o.image} alt="" width="480" height="480" loading="lazy" />
            </span>
            <span className="cfg-thumb-name">{o.name}</span>
            <span className="cfg-thumb-price">{priceText(o.priceUsd)}</span>
            <Tick on={on} />
          </button>
        )
      })}
    </div>
  )
}

// Package cards: short name, one-line description, price, tick.
function Cards({ group, isOn, onPick, labelId, includedIn }) {
  const one = group.type === 'one'
  return (
    <div className="cfg-cards" role={one ? 'radiogroup' : 'group'} aria-labelledby={labelId}>
      {group.options.map((o) => {
        const pkg = includedIn?.(o.id)
        const on = isOn(o.id) || !!pkg
        return (
          <button
            key={o.id}
            type="button"
            className={`cfg-card ${on ? 'is-selected' : ''} ${pkg ? 'is-included' : ''}`}
            onClick={() => !pkg && onPick(o)}
            {...choiceProps(one, on)}
            {...includedProps(pkg)}
          >
            {o.picture ? (
              <OptionPicture option={o} className="cfg-card-pic" />
            ) : (
              o.icon && (
                <span className="cfg-card-icon">
                  <ConfigIcon name={o.icon} width={22} height={22} />
                </span>
              )
            )}
            <span className="cfg-card-body">
              <span className="cfg-card-name">
                {o.name}
                {o.tag && <span className="cfg-tag">{o.tag}</span>}
              </span>
              {o.detail && (
                <span className="cfg-card-detail" title={o.detail}>
                  {o.detail}
                </span>
              )}
              {pkg && <span className="cfg-included">Included in {pkg.name}</span>}
            </span>
            <span className="cfg-card-price">{pkg ? '' : priceText(o.priceUsd)}</span>
            <Tick on={on} />
          </button>
        )
      })}
    </div>
  )
}

// Small extras: simple rows with name, price and a switch (or a radio dot in pick-one groups).
function Rows({ group, isOn, onPick, labelId, includedIn }) {
  const one = group.type === 'one'
  return (
    <div className="cfg-rows" role={one ? 'radiogroup' : 'group'} aria-labelledby={labelId}>
      {group.options.map((o) => {
        const pkg = includedIn?.(o.id)
        const on = isOn(o.id) || !!pkg
        return (
          <button
            key={o.id}
            type="button"
            role={one ? 'radio' : 'switch'}
            aria-checked={on}
            className={`cfg-row ${on ? 'is-selected' : ''} ${pkg ? 'is-included' : ''} ${o.picture ? 'has-pic' : ''}`}
            onClick={() => !pkg && onPick(o)}
            {...includedProps(pkg)}
          >
            {o.picture ? (
              <OptionPicture option={o} className="cfg-row-pic" />
            ) : o.swatch ? (
              <span className="cfg-row-dot" style={{ background: o.swatch }} />
            ) : (
              <span className="cfg-row-icon">{o.icon && <ConfigIcon name={o.icon} width={20} height={20} />}</span>
            )}
            <span className="cfg-row-name">
              {o.name}
              {o.tag && <span className="cfg-tag">{o.tag}</span>}
              {o.detail && <span className="cfg-row-detail">{o.detail}</span>}
              {pkg && <span className="cfg-included">Included in {pkg.name}</span>}
            </span>
            <span className="cfg-row-price">{pkg ? '' : priceText(o.priceUsd)}</span>
            <span className={`cfg-switch ${one ? 'is-radio' : ''}`} aria-hidden="true">
              <span className="cfg-switch-knob" />
            </span>
          </button>
        )
      })}
    </div>
  )
}

const LAYOUTS = { swatches: Swatches, thumbnails: Thumbnails, cards: Cards, rows: Rows }

// One option group in its display style (cards if none is set).
export default function OptionGroup(props) {
  const Layout = LAYOUTS[props.group.display] ?? Cards
  return <Layout {...props} />
}
