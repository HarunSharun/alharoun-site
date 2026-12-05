// Build page logic: selections, totals, the 3D look and share links.
// The options themselves (names, prices, part names) live in src/data/g63-options.js.
import { BASE_PRICE, CATEGORIES, MODEL } from './data/g63-options.js'
import { formatNgn } from './config.js'

export const GROUPS = CATEGORIES.flatMap((c) => c.groups.map((g) => ({ ...g, category: c })))
const OPTIONS = new Map(GROUPS.flatMap((g) => g.options.map((o) => [o.id, { ...o, group: g }])))

export const getOption = (id) => OPTIONS.get(id)

// A selection is { [groupId]: [optionId, ...] }. 'one' groups always hold exactly one id.
export function defaultSelection() {
  const sel = {}
  for (const g of GROUPS) {
    sel[g.id] = g.type === 'one' ? [(g.options.find((o) => o.standard) ?? g.options[0]).id] : []
  }
  return sel
}

export const isSelected = (sel, optionId) => {
  const opt = OPTIONS.get(optionId)
  return !!opt && (sel[opt.group.id] ?? []).includes(optionId)
}

// Packages: which chosen package includes each option, as { optionId -> package option }.
// (A package is any option with `includes`; see PACKAGES in the options file.)
export function includedBy(sel) {
  const map = new Map()
  for (const g of GROUPS) {
    for (const p of g.options) {
      if (!p.includes || !(sel[g.id] ?? []).includes(p.id)) continue
      for (const id of p.includes) if (OPTIONS.has(id) && !map.has(id)) map.set(id, { ...p, group: g })
    }
  }
  return map
}

// The options a package includes (that exist on the page), in page order.
export const includedOptions = (pkg) =>
  GROUPS.flatMap((g) => g.options.filter((o) => pkg.includes?.includes(o.id)).map((o) => ({ ...o, group: g })))

export function toggleOption(sel, optionId) {
  const opt = OPTIONS.get(optionId)
  if (!opt) return sel
  // Already included in a chosen package: nothing to pick separately.
  if (includedBy(sel).has(optionId)) return sel
  const g = opt.group
  const current = sel[g.id] ?? []
  const next =
    g.type === 'one'
      ? { ...sel, [g.id]: [optionId] }
      : { ...sel, [g.id]: current.includes(optionId) ? current.filter((id) => id !== optionId) : [...current, optionId] }
  // Choosing a package: anything it includes that was chosen on its own comes out of the build
  // (no double charging). Removing the package later leaves those options free to choose again.
  if (isSelected(next, optionId) && opt.includes?.length) {
    for (const id of opt.includes) {
      const inc = OPTIONS.get(id)
      if (inc && inc.group.type === 'many') next[inc.group.id] = (next[inc.group.id] ?? []).filter((x) => x !== id)
    }
  }
  return next
}

// Selected options, in page order (categories, then groups, then options). These are the ones with
// a price: options included in a chosen package are not in the selection (see toggleOption).
export const selectedOptions = (sel) =>
  GROUPS.flatMap((g) => g.options.filter((o) => (sel[g.id] ?? []).includes(o.id)).map((o) => ({ ...o, group: g })))

// Everything on the car: the selected options plus the ones included in chosen packages, page order.
function activeOptions(sel) {
  const included = includedBy(sel)
  return GROUPS.flatMap((g) =>
    g.options.filter((o) => (sel[g.id] ?? []).includes(o.id) || included.has(o.id)).map((o) => ({ ...o, group: g }))
  )
}

// The chosen options' prices added up, and the full price: base price + options. An option that a
// chosen package includes never counts, even if it somehow is in the selection too.
export function optionsUsd(sel) {
  const included = includedBy(sel)
  return selectedOptions(sel).reduce((sum, o) => sum + (included.has(o.id) ? 0 : o.priceUsd), 0)
}
export const totalUsd = (sel) => BASE_PRICE.priceUsd + optionsUsd(sel)

// Everything the selected options change on the 3D car, merged in page order (later wins).
//   materials: { <material name>: { tint?, roughness?, metalness? } } including the paint and the
//              parts that follow it (MODEL.followBody), which options later in the list override.
//   nodes:     { <object name>: visible }
//   swaps:     { <slot>: <material name> }
export function mergedLook(sel) {
  const look = { materials: {}, nodes: {}, swaps: {} }
  const setMaterial = (name, props) => (look.materials[name] = { ...look.materials[name], ...props })
  // Options included in a chosen package are on the car too, so their looks apply.
  const active = activeOptions(sel)
  for (const o of active) {
    if (!o.look) continue
    if (o.look.paint) {
      setMaterial(MODEL.paintMaterial, o.look.paint)
      MODEL.followBody.forEach((name) => setMaterial(name, o.look.paint))
    }
    for (const [name, props] of Object.entries(o.look.materials ?? {})) setMaterial(name, props)
    Object.assign(look.nodes, o.look.nodes)
    Object.assign(look.swaps, o.look.swaps)
  }
  // A coat (ceramic coating) goes on last, over whatever paint the other options chose: the body
  // paint and the parts painted to match it. Matte paint (an option set roughness >= 0.5, e.g. magno)
  // and chrome (metalness >= 0.9, e.g. Dark Chrome mirror caps) are left as they are.
  const coat = active.findLast((o) => o.look?.coat)?.look.coat
  if (coat) {
    for (const name of [MODEL.paintMaterial, ...MODEL.followBody]) {
      const m = look.materials[name] ?? {}
      if ((m.roughness ?? 0) >= 0.5 || (m.metalness ?? 0) >= 0.9) continue
      setMaterial(name, { coat })
    }
  }
  return look
}

// Every object name any option can show or hide, so the 3D car can be reset before applying.
export const CONTROLLED_NODES = [
  ...new Set([...MODEL.hiddenByDefault, ...[...OPTIONS.values()].flatMap((o) => Object.keys(o.look?.nodes ?? {}))]),
]

// Share links: /build?o=id1,id2,...  Unknown ids are ignored; 'one' groups fall back to their standard choice.
export const encodeSelection = (sel) => selectedOptions(sel).map((o) => o.id).join(',')

export function decodeSelection(text) {
  let sel = defaultSelection()
  const ids = (text ?? '').split(',').filter((id) => OPTIONS.has(id))
  for (const g of GROUPS) if (g.type === 'many') sel[g.id] = []
  for (const id of ids) if (!isSelected(sel, id)) sel = toggleOption(sel, id)
  return sel
}

// Price as shown on the page: "Included" for $0, otherwise naira.
export const priceText = (usd) => (usd === 0 ? 'Included' : formatNgn(usd))

// An option's sample colour; 'body' (e.g. "roof in body colour") shows the chosen paint.
export const swatchColor = (option, bodyColor) => (option.swatch === 'body' ? bodyColor : option.swatch)
