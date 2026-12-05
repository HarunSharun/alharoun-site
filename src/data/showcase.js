// Rotating 3D showcase in the home page hero.
//
// HOW TO ADD A CAR
// 1. Put the 3D file in /public/models/ (e.g. public/models/amg-gt.glb).
//    Keep each file as small as you can (ideally under ~10 MB), since phones download it.
// 2. Copy the example below into SHOWCASE, remove the // marks and edit it.
//    The order here is the order on the page. 3 to 5 cars works best.
//    With only one car there are no dots and nothing changes.
//
// FIELDS
//   name   shown under the car, e.g. 'G 63 AMG'
//   model  path to the 3D file, starting with /models/
//   link   where "View this car" goes. Use /inventory?model=<words in the car's model name>,
//          e.g. '/inventory?model=G 63' shows every inventory car whose model contains "G 63".
//          Spaces and capitals don't matter, so 'G63' finds 'Mercedes-AMG G 63' too.
//   rotationOffset  degrees to turn the car so it faces the same way as the others
//          (models are often exported facing different ways). Try 90, 180 or -90 first, then fine-tune.
//          Positive turns it anticlockwise seen from above.
//
// Every car is automatically centred, scaled to the same length as the G-Wagon and stood on the
// same ground. If one still looks off, these two OPTIONAL fields fine-tune it:
//   scale    size multiplier, e.g. 0.95 = 5% smaller, 1.1 = 10% bigger (default 1)
//   yOffset  raise (+) or lower (-) the car, as a fraction of its own height, e.g. 0.02 (default 0)
//   poster   OPTIONAL still picture shown with a "Tap to retry" button if the 3D file can't be loaded,
//            e.g. '/images/c43-still.jpg' (a transparent PNG/WebP of the car looks best on the hero).
//            Without one, only the button shows.
//
// EXAMPLE
//   { name: 'AMG GT', model: '/models/amg-gt.glb', link: '/inventory?model=AMG GT', rotationOffset: 0 },
//   { name: 'AMG GT', model: '/models/amg-gt.glb', link: '/inventory?model=AMG GT', rotationOffset: 90, scale: 0.95, yOffset: 0.02 },

// How long each car stays on screen before fading to the next one.
export const SHOWCASE_SECONDS = 9

export const SHOWCASE = [
  { name: 'C 43 AMG', model: '/models/c43-amg.glb', link: '/inventory?model=C 43', rotationOffset: 0 },
  { name: 'GLA 250', model:'/models/gl-class.glb', link: '/inventory?model=GL', rotationOffset: 0 },
  { name: 'C 63 AMG', model: '/models/c63-amg.glb', link: '/inventory?model=C 63', rotationOffset: -90 },
  { name: 'S 450', model: '/models/s450.glb', link: '/inventory?model=S 450', rotationOffset: 0 },
  // Add more cars here.
]
