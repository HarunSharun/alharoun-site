// =============================================================================
// Build page options for the Mercedes-AMG G 63. EDIT PRICES AND OPTIONS HERE.
// =============================================================================
//
// PRICES
//   priceUsd   price in US dollars. The site shows it in naira, using USD_TO_NGN in src/config.js.
//              0 shows as "Included".
//   estimate   true = our own estimate, not a confirmed price. Check these before relying on them.
//              Prices without it are real anchor prices.
//
// HOW AN OPTION LOOKS
//   swatch     a colour for the round sample (paint, leather, interior). 'body' = the chosen paint colour.
//   finish     paint only: 'solid', 'metallic' or 'matte'; the paint swatches are grouped by it
//   image      a picture (wheels: rendered from our own 3D model by scripts/wheel-thumbnails.html)
//   detail     the one-line description on a card
//   icon       the small picture on cards and rows (see src/components/ConfigIcons.jsx)
//   tag        optional one-word label shown as a small pill next to the name, e.g. 'gloss'
//   picture    optional small picture on a card or row, e.g. '/addons/cloth.jpg' (public/addons/).
//              Until that file exists, a plain placeholder (the option's icon) shows instead, so
//              dropping the real picture in later is enough: no code change needed.
//   bounce     true = the whole car does a short suspension bounce when this option is chosen
//
// PACKAGES (no double charging)
//   includes   on a package: the ids of the options it already includes, e.g. ['black-spare-ring'].
//              While the package is chosen those options show ticked, greyed out and labelled
//              "Included in <package>", cost nothing, and are listed under the package in the summary.
//              Choosing the package takes them out of the build if they were chosen on their own
//              (so their price comes off the total); removing the package frees them again.
//              Included options must be in 'many' groups (Choose any).
//   look       what it changes on the 3D car. Options without `look` still add to the price and
//              the summary.
//     look.paint      { tint, roughness?, metalness? }  the body paint (MODEL.paintMaterial), which the
//                     MODEL.followBody materials copy unless another option changes them
//     look.materials  { <material>: { tint?, roughness?, metalness? } }
//                     tint is a colour multiply. On a textured material it is scaled so the texture
//                     averages to that colour but keeps its detail (grain, ribs, leather).
//     look.nodes      { <object>: true (show) | false (hide) }
//     look.swaps      { <slot>: <material> }  put that material on every object in MODEL.slots[slot]
//     look.coat       { roughnessScale, clearcoat, clearcoatRoughness }  a finish ON TOP of whatever
//                     paint is chosen (e.g. ceramic coating): the paint's roughness is multiplied by
//                     roughnessScale and a clear coat is added. It covers the body paint and the
//                     parts painted to match it, but never matte (magno) paint or chrome.
//   Names must match the 3D file exactly (Blender names; see MODEL below). Materials are copied
//   per object before they are changed, so materials shared with other parts are never touched.
//
// GROUPS
//   type 'one'   pick exactly one (the option with `standard: true` is the starting choice)
//   type 'many'  pick any number, or none
//   display      how the options are shown:
//                'swatches'   large round colour samples (grouped by finish if the options have one);
//                             the name and price of the hovered or chosen one show underneath
//                'thumbnails' picture cards (wheels)
//                'cards'      packages: name, one-line description, price, a tick when chosen
//                'rows'       small extras: name, price and a switch
//
// CAMERA
//   view       on a category, group or option: which of MODEL.views the camera flies to when the
//              tab is opened or the option is picked (see MODEL.views)
// -----------------------------------------------------------------------------

// The 3D model and the part names inside it (public/models/g63.glb, exported from Blender).
// The car's own price, before options. The page's total is this plus the chosen options, shown in
// naira with the same USD_TO_NGN setting as every other price.
export const BASE_PRICE = { name: 'Mercedes-AMG G 63 base price', priceUsd: 195550, estimate: true }

export const MODEL = {
  // g63-opt.glb is the smaller copy made by scripts/optimize-g63.mjs (same parts and materials, the
  // never-seen leftovers removed, lighter textures). originalUrl is the untouched export, kept for
  // comparison (/build?assets=old).
  url: '/models/g63-opt.glb',
  originalUrl: '/models/g63.glb',
  name: 'Mercedes-AMG G 63',
  // Real-world size, so the car matches the photo environment (the Build page works in metres).
  // A 2019+ G 63 (W463A) is 4.873 m long with the spare wheel, 1.984 m wide and 1.966 m tall.
  // The model's body is 7.58 units long (front bumper to spare wheel), so 4.873 / 7.58 = 0.643;
  // that makes it 1.95 m tall and 1.98 m wide, within 1% of the real car.
  metresPerUnit: 0.643,
  // The body paint, and the parts painted to match it unless an option says otherwise.
  paintMaterial: 'paint_body',
  // trim_mirrors = the mirror caps: always the paint colour, unless an option (e.g. a Night package)
  // gives them their own finish.
  followBody: ['paint_roof', 'spare_ring', 'trim_mirrors'],
  // Leftovers in the 3D file that are never seen (an old 2 cm copy of the car with 707 meshes, and
  // two 2 cm specks). Hidden for good so they don't cost drawing time.
  unusedObjects: ['Sketchfab_model', 'Object_647.001', 'Object_1612.001'],
  // Objects hidden unless a selected option shows them. `Cube` only carries the spare
  // materials (leather, wood, metal, orange seats) and is never shown.
  hiddenByDefault: ['spoiler', 'bull_bar', 'Cube'],
  // Groups of objects whose material is swapped as a whole.
  slots: {
    seats: ['Object_2108.001'],
    interiorTrim: ['Object_2069.001', 'Object_2066.001'],
  },
  // MIRRORS with real reflections. In the model the mirror glass is part of the shared
  // frame_original material, so a true mirror surface (three.js Reflector) is laid 2 mm in front of
  // each glass instead, cut to the glass's own shape. Traced on the model (metres, same axes as the
  // camera views below): the centre of the glass, the direction it faces, and its outline in the
  // glass plane (x across, y up, from the centre), kept 3 mm inside the glass edge.
  mirrors: [
    {
      name: 'left',
      centre: [0.987, 0.316, 0.594],
      normal: [-0.404, 0.044, -0.914],
      outline: [[0.054, 0.069], [-0.012, 0.063], [-0.045, 0.054], [-0.063, 0.045], [-0.072, 0.036], [-0.078, 0.027], [-0.081, 0.018], [-0.084, 0.009], [-0.087, 0], [-0.087, -0.009], [-0.09, -0.018], [-0.09, -0.027], [-0.087, -0.036], [-0.084, -0.045], [-0.075, -0.054], [-0.066, -0.063], [-0.036, -0.069], [0.048, -0.069], [0.057, -0.063], [0.063, -0.054], [0.066, -0.045], [0.069, -0.036], [0.072, -0.027], [0.075, -0.018], [0.078, -0.009], [0.081, 0], [0.081, 0.009], [0.084, 0.018], [0.084, 0.027], [0.087, 0.036], [0.087, 0.045], [0.09, 0.054], [0.09, 0.063], [0.081, 0.069]],
    },
    {
      name: 'right',
      centre: [-0.987, 0.316, 0.594],
      normal: [0.404, 0.043, -0.914],
      outline: [[-0.081, 0.069], [-0.09, 0.063], [-0.09, 0.054], [-0.087, 0.045], [-0.087, 0.036], [-0.084, 0.027], [-0.084, 0.018], [-0.081, 0.009], [-0.081, 0], [-0.078, -0.009], [-0.075, -0.018], [-0.072, -0.027], [-0.069, -0.036], [-0.066, -0.045], [-0.063, -0.054], [-0.057, -0.063], [-0.048, -0.069], [0.036, -0.069], [0.066, -0.063], [0.075, -0.054], [0.084, -0.045], [0.087, -0.036], [0.09, -0.027], [0.09, -0.018], [0.087, -0.009], [0.087, 0], [0.084, 0.009], [0.081, 0.018], [0.078, 0.027], [0.072, 0.036], [0.063, 0.045], [0.045, 0.054], [0.009, 0.063], [-0.054, 0.069]],
    },
    {
      name: 'rear-view',
      centre: [0.008, 0.67, 0.447],
      normal: [0.25, 0, -0.968],
      outline: [[-0.102, 0.021], [-0.108, 0.015], [-0.108, 0.006], [-0.108, -0.003], [-0.108, -0.012], [-0.105, -0.021], [-0.072, -0.021], [0.075, -0.021], [0.105, -0.021], [0.108, -0.012], [0.108, -0.003], [0.108, 0.006], [0.108, 0.015], [0.105, 0.021]],
    },
  ],

  // CAMERA VIEWS. The camera flies (about 1 second) to a view when a tab is opened (the category's
  // `view`) or an option is picked (the option's `view`, else its group's, else its category's).
  // Positions are in metres from the centre of the car:
  //   x: + towards the car's left side (the side the default view looks at)
  //   y: + up (the ground is at -1.0, the roof at +0.94)
  //   z: + towards the front (the grille is at +2.3, the spare wheel at -2.4)
  // camera = where the camera stands, target = the point it looks at. 'overview' is the default wide
  // three-quarter view, framed automatically for the screen; the "Reset view" button returns to it.
  // Limits: at most 16 m from the target and no more than about 34 degrees above it.
  views: {
    overview: { auto: true },
    wheel: { camera: [2.62, -0.03, 3.71], target: [0.82, -0.61, 1.51] }, // front left wheel
    rearTop: { camera: [2.6, 3.6, -6.6], target: [0, 0.6, -0.9] }, // spoiler and roof
    front: { camera: [1.2, 0.5, 7.2], target: [0, -0.1, 1.5] }, // bull bar, grille, badges
    side: { camera: [6.8, 0.9, 0.6], target: [0.5, 0.35, 0] }, // mirrors, window trim
    lowSide: { camera: [4.2, -0.45, 1.2], target: [0.9, -0.6, 0.06] }, // running boards
    // The G 63's exhausts exit at the sides, just in front of the rear wheels.
    rearLow: { camera: [3.4, -0.4, -4.4], target: [0.95, -0.65, -0.7] }, // exhausts
    rear: { camera: [2.0, 0.9, -7.6], target: [0, 0.1, -2.2] }, // spare wheel
    // Inside views (inside: true): the camera stays where it is and dragging only turns the view,
    // up to `look` degrees left/right (yaw) and up/down (pitch); no zoom, so it never leaves the
    // cabin. It goes back outside only when an exterior view is chosen (or Reset view).
    // fov: lens width in degrees (default 40); the cabin is small, so a wider lens shows more of it.
    // The driver sits on the car's left (+x); the front passenger on the right (-x).
    // Trims, steering wheel: from between the front seats at shoulder height, looking forward with a
    // wide lens: the steering wheel, the centre console and the dashboard trim up close.
    // hfov: lens width measured across the screen (degrees), so the same width of cabin fits on
    // any screen shape (used instead of fov).
    cabin: {
      camera: [0.03, 0.34, -0.1],
      target: [0.2, 0.06, 0.8],
      hfov: 88,
      inside: true,
      look: { yaw: 40, pitch: 22 },
    },
    // Seat leather and interior colour: from the passenger side of the dashboard by the
    // mirror, looking back at the front seats and part of the rear seats. (Measured inside the cabin:
    // the windscreen is at z 0.67 at this height and the headliner at y 0.75, so stay behind/below.)
    cabinSeats: {
      camera: [-0.25, 0.6, 0.5],
      target: [0.12, -0.1, -1.4],
      fov: 72,
      inside: true,
      look: { yaw: 40, pitch: 22 },
    },
  },
}

// Finishes shared by several options.
const GLOSS_BLACK = { tint: '#111111', metalness: 0.5, roughness: 0.2 }
const DARK_CHROME = { tint: '#45474b', metalness: 1, roughness: 0.15 }
const BLACK_BOARDS = { tint: '#151515' }
const EXTERIOR_TRIM = ['trim_grille', 'trim_mirrors', 'trim_windows', 'trim_badges', 'trim_exhaust']
const allTrim = (finish) => Object.fromEntries(EXTERIOR_TRIM.map((name) => [name, finish]))
// Ceramic coating: roughness x0.45 (the body paint goes from 0.14 to 0.06, so reflections are
// sharper) plus a full, very smooth clear coat on top (the wet-look layer). Subtle on purpose.
const CERAMIC_COAT = { roughnessScale: 0.45, clearcoat: 1, clearcoatRoughness: 0.03 }
// The file has two running-board materials on two overlapping meshes; both change together.
const RUNNING_BOARDS = { running_boards: BLACK_BOARDS, 'running_boards.001': BLACK_BOARDS }

export const CATEGORIES = [
  {
    id: 'paint',
    label: 'Paint',
    view: 'overview',
    groups: [
      {
        id: 'paint',
        label: 'Paint colour',
        type: 'one',
        display: 'swatches',
        // Paint is always free.
        options: [
          // Polar White is the first option and the colour the page opens with.
          // Solid
          { id: 'polar-white', finish: 'solid', name: 'Polar White', priceUsd: 0, swatch: '#e9e8e4', standard: true, look: { paint: { tint: '#e9e8e4' } } },
          { id: 'black', finish: 'solid', name: 'Black', priceUsd: 0, swatch: '#0e0e10', look: { paint: { tint: '#0e0e10' } } },
          { id: 'desert-sand', finish: 'solid', name: 'MANUFAKTUR Desert Sand', priceUsd: 0, swatch: '#b89a6a', look: { paint: { tint: '#b89a6a' } } },
          { id: 'jupiter-red', finish: 'solid', name: 'MANUFAKTUR Jupiter Red', priceUsd: 0, swatch: '#a8161d', look: { paint: { tint: '#a8161d' } } },
          { id: 'china-blue', finish: 'solid', name: 'MANUFAKTUR China Blue', priceUsd: 0, swatch: '#1d4f91', look: { paint: { tint: '#1d4f91' } } },
          { id: 'sun-yellow', finish: 'solid', name: 'MANUFAKTUR Sun Yellow', priceUsd: 0, swatch: '#e0b21e', look: { paint: { tint: '#e0b21e' } } },
          // Metallic
          { id: 'obsidian-black', finish: 'metallic', name: 'Obsidian Black metallic', priceUsd: 0, swatch: '#15161a', look: { paint: { tint: '#15161a' } } },
          { id: 'selenite-grey', finish: 'metallic', name: 'Selenite Grey metallic', priceUsd: 0, swatch: '#5f6266', look: { paint: { tint: '#5f6266' } } },
          { id: 'mojave-silver', finish: 'metallic', name: 'Mojave Silver metallic', priceUsd: 0, swatch: '#a7a39a', look: { paint: { tint: '#a7a39a' } } },
          { id: 'rubellite-red', finish: 'metallic', name: 'Rubellite Red metallic', priceUsd: 0, swatch: '#7a1f2b', look: { paint: { tint: '#7a1f2b' } } },
          { id: 'sodalite-blue', finish: 'metallic', name: 'Sodalite Blue metallic', priceUsd: 0, swatch: '#1f3a5f', look: { paint: { tint: '#1f3a5f' } } },
          { id: 'emerald-green', finish: 'metallic', name: 'Emerald Green metallic', priceUsd: 0, swatch: '#1f4234', look: { paint: { tint: '#1f4234' } } },
          // Matte (MANUFAKTUR magno)
          { id: 'night-black-magno', finish: 'matte', name: 'MANUFAKTUR Night Black magno', priceUsd: 0, swatch: '#1b1b1c', look: { paint: { tint: '#1b1b1c', roughness: 0.62, metalness: 0.3 } } },
          { id: 'monza-grey-magno', finish: 'matte', name: 'MANUFAKTUR Monza Grey magno', priceUsd: 0, swatch: '#4e5255', look: { paint: { tint: '#4e5255', roughness: 0.62, metalness: 0.3 } } },
          { id: 'platinum-magno', finish: 'matte', name: 'MANUFAKTUR Platinum magno', priceUsd: 0, swatch: '#9b9b97', look: { paint: { tint: '#9b9b97', roughness: 0.62, metalness: 0.3 } } },
          { id: 'cashmere-white-magno', finish: 'matte', name: 'MANUFAKTUR Cashmere White magno', priceUsd: 0, swatch: '#d8d2c6', look: { paint: { tint: '#d8d2c6', roughness: 0.62, metalness: 0.3 } } },
          { id: 'kalahari-gold-magno', finish: 'matte', name: 'MANUFAKTUR Kalahari Gold magno', priceUsd: 0, swatch: '#a08a63', look: { paint: { tint: '#a08a63', roughness: 0.62, metalness: 0.3 } } },
          { id: 'olive-magno', finish: 'matte', name: 'MANUFAKTUR Olive magno', priceUsd: 0, swatch: '#4c5140', look: { paint: { tint: '#4c5140', roughness: 0.62, metalness: 0.3 } } },
        ],
      },
    ],
  },

  {
    id: 'wheels',
    label: 'Wheels',
    view: 'wheel',
    groups: [
      {
        id: 'wheels',
        label: 'Wheels',
        type: 'one',
        display: 'thumbnails',
        options: [
          {
            id: 'wheels-20-twin-spoke',
            name: '20-inch AMG 5-twin-spoke wheels',
            image: '/build/wheels/wheels-20-twin-spoke.webp',
            priceUsd: 0,
            estimate: true,
            icon: 'wheel',
            standard: true,
            look: { nodes: { wheel_1: true, wheel_2: false } },
          },
          {
            id: 'wheels-20-black',
            name: '20-inch AMG 5-twin-spoke wheels, gloss black',
            image: '/build/wheels/wheels-20-black.webp',
            priceUsd: 950,
            estimate: true,
            icon: 'wheel',
            look: { nodes: { wheel_1: true, wheel_2: false }, materials: { wheel_1_rim: { tint: '#161616' } } },
          },
          {
            id: 'wheels-22-amg',
            name: '22-inch AMG forged cross-spoke wheels',
            image: '/build/wheels/wheels-22-amg.webp',
            priceUsd: 4650,
            icon: 'wheel',
            look: { nodes: { wheel_1: false, wheel_2: true } },
          },
        ],
      },
    ],
  },

  {
    id: 'exterior',
    label: 'Exterior Packages',
    view: 'front',
    groups: [
      {
        id: 'exterior-trim',
        label: 'Exterior trim',
        type: 'one',
        display: 'cards',
        options: [
          // look: {} = the 3D file's own look (chrome).
          { id: 'trim-chrome', name: 'Chrome exterior trim', detail: 'Polished chrome grille, window trim, badges and exhaust tips.', priceUsd: 0, estimate: true, icon: 'package', standard: true, look: {} },
          {
            id: 'amg-night-package',
            name: 'AMG Night Package',
            // Black running boards are part of the real package (and of its look here). The black
            // spare-wheel ring is listed in some markets' Night Package but not all: CHECK.
            includes: ['manufaktur-black-boards', 'black-spare-ring'],
            detail: 'Gloss black grille, mirrors, window trim, badges, exhaust tips and running boards.',
            priceUsd: 3050,
            icon: 'package',
            look: { materials: { ...allTrim(GLOSS_BLACK), ...RUNNING_BOARDS } },
          },
          {
            id: 'dark-chrome-package',
            name: 'Dark Chrome Package',
            // Dark chrome trim only; none of it is sold separately on this page.
            includes: [],
            detail: 'Dark chrome grille, mirrors, window trim, badges and exhaust tips.',
            priceUsd: 1450,
            estimate: true,
            icon: 'package',
            look: { materials: allTrim(DARK_CHROME) },
          },
          {
            id: 'two-finish-package',
            name: 'Two-Finish Package',
            // Trim finishes only; none of it is sold separately on this page.
            includes: [],
            view: 'side',
            detail: 'Dark chrome grille and badges with gloss black mirrors, window trim and exhaust tips.',
            priceUsd: 1950,
            estimate: true,
            icon: 'package',
            look: {
              materials: {
                trim_grille: DARK_CHROME,
                trim_badges: DARK_CHROME,
                trim_mirrors: GLOSS_BLACK,
                trim_windows: GLOSS_BLACK,
                trim_exhaust: GLOSS_BLACK,
              },
            },
          },
        ],
      },
      {
        id: 'roof',
        label: 'Roof colour',
        type: 'one',
        display: 'swatches',
        view: 'rearTop',
        options: [
          { id: 'roof-body', name: 'Roof in body colour', priceUsd: 0, swatch: 'body', standard: true, look: {} },
          {
            id: 'roof-obsidian',
            name: 'Obsidian Black roof',
            priceUsd: 1200,
            estimate: true,
            swatch: '#15161a',
            look: { materials: { paint_roof: { tint: '#15161a' } } },
          },
          {
            id: 'roof-night-magno',
            name: 'Night Black magno roof (matte)',
            priceUsd: 1650,
            estimate: true,
            swatch: '#1b1b1c',
            look: { materials: { paint_roof: { tint: '#1b1b1c', roughness: 0.62, metalness: 0.3 } } },
          },
        ],
      },
      {
        id: 'exterior-extras',
        label: 'Exterior extras',
        type: 'many',
        display: 'cards',
        options: [
          { id: 'roof-spoiler', view: 'rearTop', name: 'AMG roof spoiler', detail: 'Rear roof spoiler in gloss black.', priceUsd: 1850, estimate: true, icon: 'spoiler', look: { nodes: { spoiler: true } } },
          { id: 'bull-bar', name: 'Front bull bar', detail: 'Black steel protection bar across the front bumper.', priceUsd: 2400, estimate: true, icon: 'package', look: { nodes: { bull_bar: true } } },
          {
            id: 'manufaktur-black-boards',
            name: 'MANUFAKTUR black running boards',
            detail: 'Running boards in black instead of brushed aluminium.',
            view: 'lowSide',
            priceUsd: 900,
            estimate: true,
            icon: 'trim',
            look: { materials: RUNNING_BOARDS },
          },
          {
            id: 'black-spare-ring',
            name: 'Black spare-wheel ring',
            detail: 'Gloss black ring around the spare wheel cover.',
            view: 'rear',
            priceUsd: 350,
            estimate: true,
            icon: 'wheel',
            look: { materials: { spare_ring: { tint: '#111111' } } },
          },
        ],
      },
    ],
  },

  {
    id: 'interior',
    label: 'Interior',
    view: 'cabinSeats',
    groups: [
      {
        id: 'upholstery',
        label: 'Seat leather',
        type: 'one',
        display: 'swatches',
        options: [
          { id: 'nappa-black', name: 'Black Nappa leather', priceUsd: 0, estimate: true, swatch: '#1a1a1a', standard: true, look: { swaps: { seats: 'seat_black' } } },
          { id: 'nappa-saddle', name: 'Saddle Brown Nappa leather', priceUsd: 0, estimate: true, swatch: '#5a3b2e', look: { swaps: { seats: 'leather_seats' } } },
          {
            id: 'nappa-macchiato',
            name: 'Macchiato Beige Nappa leather',
            priceUsd: 0,
            estimate: true,
            swatch: '#c9b28f',
            look: { swaps: { seats: 'leather_seats' }, materials: { leather_seats: { tint: '#c9b28f' } } },
          },
          {
            id: 'manufaktur-red',
            name: 'MANUFAKTUR Classic Red Nappa leather',
            priceUsd: 1450,
            estimate: true,
            swatch: '#7c1c22',
            look: { swaps: { seats: 'leather_seats' }, materials: { leather_seats: { tint: '#7c1c22' } } },
          },
          { id: 'manufaktur-orange', name: 'MANUFAKTUR Orange Nappa leather', priceUsd: 1450, estimate: true, swatch: '#b4541c', look: { swaps: { seats: 'seat_orange' } } },
          {
            id: 'manufaktur-platinum-white',
            name: 'MANUFAKTUR Platinum White Pearl Nappa leather',
            priceUsd: 1450,
            estimate: true,
            swatch: '#ece9e2',
            look: { swaps: { seats: 'leather_seats' }, materials: { leather_seats: { tint: '#e6e2da' } } },
          },
        ],
      },
      {
        id: 'interior-colour',
        // Tints the cabin's main material: dashboard, doors, pillars, headliner and the rest of the
        // interior (everything except the seat leather and the trim).
        label: 'Interior colour',
        type: 'one',
        display: 'swatches',
        options: [
          { id: 'cabin-black', name: 'Black interior', priceUsd: 0, estimate: true, swatch: '#1c1c1c', standard: true, look: {} },
          {
            id: 'cabin-macchiato',
            name: 'Macchiato Beige interior',
            priceUsd: 650,
            estimate: true,
            swatch: '#b9a383',
            look: { materials: { MMercedesAMG_G63SUVRewardRecycled_2020InteriorA_Material1: { tint: '#9c8a6e' } } },
          },
          {
            id: 'cabin-red',
            name: 'Classic Red interior',
            priceUsd: 650,
            estimate: true,
            swatch: '#6e1a20',
            look: { materials: { MMercedesAMG_G63SUVRewardRecycled_2020InteriorA_Material1: { tint: '#5e171c' } } },
          },
          {
            id: 'cabin-truffle',
            name: 'Truffle Brown interior',
            priceUsd: 650,
            estimate: true,
            swatch: '#4b3328',
            look: { materials: { MMercedesAMG_G63SUVRewardRecycled_2020InteriorA_Material1: { tint: '#432d24' } } },
          },
          {
            id: 'cabin-titanium',
            name: 'Titanium Grey Pearl interior',
            priceUsd: 650,
            estimate: true,
            swatch: '#8e9092',
            look: { materials: { MMercedesAMG_G63SUVRewardRecycled_2020InteriorA_Material1: { tint: '#7f8183' } } },
          },
          {
            id: 'cabin-platinum-white',
            name: 'MANUFAKTUR Platinum White Pearl interior',
            priceUsd: 1450,
            estimate: true,
            swatch: '#ece9e2',
            look: { materials: { MMercedesAMG_G63SUVRewardRecycled_2020InteriorA_Material1: { tint: '#ddd9d1' } } },
          },
        ],
      },
      {
        id: 'interior-trim',
        label: 'Interior trim',
        type: 'one',
        display: 'cards',
        view: 'cabin',
        options: [
          { id: 'trim-piano', name: 'Piano black lacquer trim', detail: 'Deep gloss black on the dashboard and doors.', priceUsd: 0, estimate: true, icon: 'trim', standard: true, look: { swaps: { interiorTrim: 'trim_piano' } } },
          { id: 'trim-carbon', name: 'AMG carbon fiber trim', detail: 'Woven carbon fibre with a clear gloss finish.', priceUsd: 3700, icon: 'trim', look: { swaps: { interiorTrim: 'trim_carbon' } } },
          { id: 'trim-oak', name: 'Grey oak wood trim', detail: 'Open-pore oak with a soft grey tone.', priceUsd: 650, estimate: true, icon: 'trim', look: { swaps: { interiorTrim: 'trim_wood_oak' } } },
          { id: 'trim-brown', name: 'Natural brown oak wood trim', detail: 'Light open-pore oak in a natural finish.', priceUsd: 650, estimate: true, icon: 'trim', look: { swaps: { interiorTrim: 'trim_wood_brown' } } },
          {
            id: 'trim-walnut',
            name: 'Black walnut wood trim',
            detail: 'Dark walnut with a rich grain.',
            priceUsd: 750,
            estimate: true,
            icon: 'trim',
            // The walnut texture in the file is light; tinted to a deep walnut brown (grain kept).
            look: { swaps: { interiorTrim: 'trim_wood_walnut' }, materials: { trim_wood_walnut: { tint: '#3a2418' } } },
          },
          { id: 'trim-metal', name: 'Brushed aluminium trim', detail: 'Fine-brushed metal for a technical look.', priceUsd: 550, estimate: true, icon: 'trim', look: { swaps: { interiorTrim: 'trim_metal' } } },
        ],
      },
    ],
  },

  {
    id: 'addons',
    label: 'Add-ons',
    view: 'overview',
    groups: [
      {
        id: 'addons',
        label: 'Add-ons',
        type: 'many',
        display: 'cards',
        options: [
          { id: 'rear-entertainment', view: 'cabin', name: 'Rear-seat entertainment', detail: 'Two screens on the front seat backs for rear passengers.', priceUsd: 2990, estimate: true, icon: 'screen', picture: '/addons/screens.jpg' },
          { id: 'burmester', view: 'cabin', name: 'Burmester High-End 3D surround sound', detail: 'Premium sound system with speakers in the roof.', priceUsd: 4950, estimate: true, icon: 'speaker', picture: '/addons/burmester.jpg' },
          {
            id: 'ceramic-coating',
            view: 'overview',
            name: 'Ceramic paint protection',
            detail: 'A hard coat that keeps the paint glossy and easy to clean.',
            priceUsd: 1200,
            estimate: true,
            icon: 'sparkle',
            tag: 'gloss',
            // No new part: the paint itself gets glossier (see look.coat above).
            look: { coat: CERAMIC_COAT },
          },
        ],
      },
      {
        id: 'accessories',
        label: 'Accessories',
        type: 'many',
        display: 'rows',
        options: [
          { id: 'dash-cam', view: 'cabin', name: 'Front and rear dash cam', detail: 'Records the road ahead and behind.', priceUsd: 200, estimate: true, icon: 'camera', picture: '/addons/dashcam.jpg' },
          { id: 'floor-mats', view: 'cabin', name: 'All-weather floor mats', priceUsd: 250, estimate: true, icon: 'mat' },
          { id: 'cleaning-cloth', view: 'overview', name: 'Microfibre cleaning cloth', detail: 'Soft cloth for paint, glass and screens.', priceUsd: 25, estimate: true, icon: 'sparkle', picture: '/addons/cloth.jpg' },
        ],
      },
    ],
  },

  {
    id: 'performance',
    label: 'Performance and Safety',
    view: 'overview',
    groups: [
      {
        id: 'performance',
        label: 'Packages',
        type: 'many',
        display: 'cards',
        options: [
          {
            id: 'amg-drivers-package',
            name: "AMG Driver's Package",
            detail: 'Higher top speed',
            priceUsd: 2500,
            estimate: true,
            icon: 'gauge',
            picture: '/addons/drivers-package.jpg',
            // Raised top speed limiter (and, in some markets, an AMG driving course). Nothing else
            // on this page is part of it.
            includes: [],
          },
          {
            id: 'active-ride',
            view: 'lowSide',
            name: 'AMG Active Ride Control suspension',
            detail: 'Adaptive suspension that keeps the body flat in corners.',
            priceUsd: 3900,
            estimate: true,
            icon: 'suspension',
            bounce: true,
          },
          {
            id: 'driver-assistance',
            name: 'Driver Assistance Package',
            detail: 'Adaptive cruise, lane keeping and blind-spot assist.',
            priceUsd: 1950,
            estimate: true,
            icon: 'shield',
            picture: '/addons/driver-assist.jpg',
            // Adaptive cruise, steering and lane-change assist, blind-spot assist, PRE-SAFE PLUS.
            // None of these is sold separately on this page (the dash cam is not part of it).
            includes: [],
          },
        ],
      },
    ],
  },
]
