// Car inventory shown on the /inventory page.
//
// HOW TO ADD A CAR
// 1. Put its photos in /public/cars/ (e.g. public/cars/e300-2019-front.jpg).
//    Keep each photo under ~300 KB so the page stays fast on mobile data.
// 2. Copy the example below into the CARS list, remove the // marks, and edit it.
//
// FIELDS
//   id              unique short name, no spaces (used internally)
//   category        'ready'        = Ready to Drive (foreign used)
//                   'restoration'  = Restoration Picks (accident cars sourced in Nigeria)
//   model           e.g. 'Mercedes-Benz E 300'
//   year            number, e.g. 2019
//   mileage         number in km, e.g. 48000 (or null if unknown)
//   price           number in naira, no commas, e.g. 45000000
//   description     one or two short sentences
//   conditionNotes  honest notes on condition / damage ('' if none)
//   photos          list of paths starting with /cars/. The first one is the main photo.
//   status          'available' or 'sold'
//
// EXAMPLE
//   {
//     id: 'e300-2019-black',
//     category: 'ready',
//     model: 'Mercedes-Benz E 300',
//     year: 2019,
//     mileage: 48000,
//     price: 45000000,
//     description: 'Foreign used, AMG Line, panoramic roof, full service history.',
//     conditionNotes: 'Minor stone chips on the bonnet. No accident history.',
//     photos: ['/cars/e300-2019-front.jpg', '/cars/e300-2019-side.jpg', '/cars/e300-2019-interior.jpg'],
//     status: 'available',
//   },

export const CARS = [
  // Add cars here.
]

export const CATEGORIES = [
  {
    id: 'ready',
    label: 'Ready to Drive',
    blurb: 'Foreign used Mercedes-Benz, cleared and ready for the road.',
  },
  {
    id: 'restoration',
    label: 'Restoration Picks',
    blurb: 'Accident cars sourced in Nigeria that we can fix and customize to your taste.',
  },
]
