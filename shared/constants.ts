// Values used by both the server (validation) and the client (forms).

export const CATEGORIES = [
  'Plumbing',
  'Electrical',
  'Painting',
  'Carpentry',
  'Tiling',
  'Heating',
  'Roofing',
  'Appliance repair',
  'Moving',
  'Other',
] as const

// Coordinates let us sort handymen and jobs by distance.
export const CITIES = {
  Sarajevo: { lat: 43.856, lng: 18.413 },
  'Banja Luka': { lat: 44.772, lng: 17.191 },
  Tuzla: { lat: 44.538, lng: 18.676 },
  Zenica: { lat: 44.204, lng: 17.908 },
  Mostar: { lat: 43.343, lng: 17.808 },
  Bihać: { lat: 44.817, lng: 15.871 },
  Brčko: { lat: 44.873, lng: 18.81 },
  Bijeljina: { lat: 44.757, lng: 19.214 },
  Prijedor: { lat: 44.98, lng: 16.714 },
  Doboj: { lat: 44.732, lng: 18.087 },
  Travnik: { lat: 44.226, lng: 17.666 },
  Goražde: { lat: 43.667, lng: 18.976 },
  Trebinje: { lat: 42.712, lng: 18.344 },
  Livno: { lat: 43.827, lng: 17.007 },
} as const

export const PROBLEM_REASONS = {
  no_show: 'Never showed up',
  unfinished: 'Left the job unfinished',
  price_changed: 'Demanded more than agreed',
  bad_work: 'Work was done badly',
  nobody_home: 'Customer was not home',
} as const

/** Reported by the handyman. All other reasons are for the customer. */
export const CUSTOMER_NO_SHOW = 'nobody_home'

export type Category = (typeof CATEGORIES)[number]
export type City = keyof typeof CITIES
export type ProblemReason = keyof typeof PROBLEM_REASONS

export const CITY_NAMES = Object.keys(CITIES) as City[]

/** The longest job a handyman can plan in one offer. */
export const MAX_JOB_DAYS = 60

/** The most a customer can add for an urgent job, in KM. */
export const MAX_URGENT_BONUS = 1000

/** Photos per side: before the work and after it. */
export const MAX_PHOTOS = 3

/** Older work a handyman can add to the profile. */
export const MAX_WORK_SAMPLES = 20

/** Days after a job closes in which both sides may leave a review. */
export const REVIEW_WINDOW_DAYS = 14

/** Days a customer has to respond after the handyman marks work as finished. */
export const AUTO_COMPLETE_DAYS = 7

/** A final price up to 10% above the agreed price still counts as honest. */
export const PRICE_TOLERANCE = 1.1

export const MAX_MATERIALS = 15

/** Guarantee a handyman can give, in months. 0 means none. */
export const GUARANTEE_MONTHS = [0, 3, 6, 12, 24] as const

/** Days to answer a guarantee request before the profile shows it as ignored. */
export const GUARANTEE_ANSWER_DAYS = 14

/** How often a reminder can come back, in months. */
export const REPEAT_MONTHS = [6, 12, 24] as const
export type RepeatMonths = (typeof REPEAT_MONTHS)[number]

/** A reminder shows up this many days before the date. */
export const REMINDER_DAYS_BEFORE = 14

/** Exact tasks, so prices are compared with the same kind of work. */
export const TASKS: Record<Category, readonly string[]> = {
  Plumbing: ['Leak repair', 'Blocked drain', 'Toilet repair', 'New tap or shower head', 'Connect a machine', 'New pipes'],
  Electrical: ['Sockets and switches', 'Lights', 'Fuse box', 'New wiring', 'Intercom'],
  Painting: ['One room or hallway', 'Whole flat', 'Mould treatment'],
  Carpentry: ['Door or window repair', 'Custom furniture', 'Furniture assembly'],
  Tiling: ['Floor tiles', 'Wall tiles', 'Terrace or balcony'],
  Heating: ['Boiler service', 'Radiators', 'Stove or chimney', 'New boiler'],
  Roofing: ['Roof leak', 'Gutters', 'New roof'],
  'Appliance repair': ['Washing machine or dishwasher', 'Oven or stove', 'Fridge', 'AC cleaning'],
  Moving: ['A few items', 'Whole flat'],
  Other: [],
}
