// The shape of the data that travels between server and client.
import type { Category, City, ProblemReason } from './constants.ts'

export type Role = 'customer' | 'handyman'
export type JobStatus = 'open' | 'in_progress' | 'completed' | 'problem' | 'cancelled'

/** Floor, apartment and note are empty for a house without them. */
export type Address = { street: string; floor: string; apartment: string; note: string }

export type CurrentUser = {
  id: number
  role: Role
  name: string
  email: string
  phone: string
  city: City
  /** Customers only. Used to fill in the form for a new job. */
  address: Address | null
}

/**
 * waiting: the handyman has not answered yet, unanswered: they never did,
 * unknown: the customer never wrote what they paid.
 */
export type PaymentState = 'waiting' | 'confirmed' | 'unanswered' | 'disputed' | 'unknown'

export type PaymentRecord = {
  total: number
  disputed: number
  disputedPeople: number
  /** True when disputes with several different people form a pattern. */
  hasPattern: boolean
}

export type Reliability = {
  noShows: number
  /** No-shows this person says are not true. */
  contestedNoShows: number
  cancelled: number
  /** Cancelled on the agreed day itself. */
  cancelledLate: number
}

export type DayChange = {
  id: number
  proposedBy: Role
  oldDay: string
  newDay: string
  status: 'pending' | 'accepted' | 'declined'
}

export type Reputation = {
  /** Weighted score from 1 to 5, or null when no review counts yet. */
  score: number | null
  reviewCount: number
  completedJobs: number
  /** Without no-shows, which are counted in reliability. */
  problemJobs: number
  /** Jobs where the customer approved a higher price after work started. */
  raisedPriceJobs: number
  /** Percent of paid jobs that ended close to the agreed price. */
  priceHonesty: number | null
  payments: PaymentRecord
  reliability: Reliability
  guarantee: GuaranteeRecord
}

export type Photo = { id: number; kind: 'before' | 'after' }

export type PriceChange = {
  id: number
  newPrice: number
  reason: string
  status: 'pending' | 'approved' | 'declined'
  createdAt: string
}

export type Booking = { jobId: number; title: string; city: City; startDate: string; days: number }

export type MyCalendar = {
  bookings: Booking[]
  daysOff: string[]
  busyDays: string[]
  nextFreeDay: string
  /** How many customers hope for an earlier day. */
  waitingCustomers: number
}

export type Earning = { jobId: number; title: string; day: string; amount: number }

export type Stats = {
  handymen: number
  completedJobs: number
  /** Total KM customers paid above the agreed price. */
  overchargedKm: number
}

export type Review = {
  id: number
  jobId: number
  jobTitle: string
  category: Category
  authorName: string
  rating: number
  comment: string
  createdAt: string
  quotedPrice: number
  /** The quote, or the new price if the customer approved a change. */
  agreedPrice: number
  finalPrice: number | null
  /** What the handyman says they received. */
  receivedPrice: number | null
  paymentState: PaymentState
  problemReason: ProblemReason | null
  /** The other side says this no-show is not true. */
  isContested: boolean
  /** How much the review counts, from 0 to 1. */
  weight: number
  /** Plain-language reasons why the weight is below 1. */
  weightReasons: string[]
  reply: string | null
  photos: Photo[]
}

export type HandymanSummary = {
  id: number
  name: string
  city: City
  bio: string
  categories: Category[]
  memberSince: string
  distanceKm: number | null
  nextFreeDay: string
  reputation: Reputation
  /** Whether the logged-in customer saved this handyman. */
  isSaved: boolean
  /** Whether the customer wants to know about an earlier free day. */
  isWaiting: boolean
}

export type SavedHandyman = HandymanSummary & {
  /** The free day the customer was told, set only when an earlier one opened. */
  earlierThan: string | null
}

export type WorkItem = {
  title: string
  category: Category
  photos: Photo[]
  /** Null for a real job from this site, otherwise the handyman added it alone. */
  sampleId: number | null
}

export type HandymanProfile = HandymanSummary & {
  reviews: Review[]
  /** Days that are booked or off. Customers do not see which. */
  busyDays: string[]
  work: WorkItem[]
}

export type JobSummary = {
  id: number
  title: string
  description: string
  category: Category
  task: string | null
  city: City
  status: JobStatus
  createdAt: string
  offerCount: number
  distanceKm: number | null
  /** True when the customer asked the current handyman directly. */
  invitedYou: boolean
  /** The first photo of the job, if this user may see it. */
  photoId: number | null
  /** Extra KM for starting today or tomorrow. Null when the job is not urgent. */
  urgentBonus: number | null
  /** The customer has payment disputes with several handymen. */
  hasCustomerWarning: boolean
  /** Null for people who do not take part in the job. */
  paymentState: PaymentState | null
  /** For the customer: the handyman who cancelled, so the job is open again. */
  cancelledBy: string | null
}

export type Offer = {
  id: number
  handymanId: number
  handymanName: string
  /** The price for the work, including the extra for an urgent job. */
  price: number
  startDate: string
  days: number
  /** False when another job took these days in the meantime. */
  isStillFree: boolean
  message: string
  materials: Material[]
  /** 0 means no guarantee. */
  guaranteeMonths: number
  createdAt: string
  reputation: Reputation
}

export type Contact = { id: number; name: string; phone: string }

export type JobDetail = JobSummary & {
  customer: { id: number; name: string; reputation: Reputation }
  /** Customers see every offer, handymen see only their own. */
  offers: Offer[]
  acceptedOfferId: number | null
  /** This handyman cancelled the job before and cannot offer again. */
  youCancelled: boolean
  /** The other side's phone number, shared only after an offer is accepted. */
  contact: Contact | null
  /** For the customer, and for the chosen handyman while the work is going on. */
  address: Address | null
  finishedAt: string | null
  /** Work plus the materials the handyman buys. */
  agreedPrice: number | null
  guarantee: Guarantee | null
  priceChanges: PriceChange[]
  photos: Photo[]
  finalPrice: number | null
  receivedPrice: number | null
  canAnswerPayment: boolean
  problemReason: ProblemReason | null
  isContested: boolean
  canContest: boolean
  dayChanges: DayChange[]
  canReview: boolean
  youReviewed: boolean
  reviewsPublished: boolean
}

export type PriceGuide = {
  category: Category
  /** Null when the prices are from the whole service. */
  task: string | null
  sampleSize: number
  low: number
  average: number
  high: number
} | null

export type IntegrityReport = {
  valid: boolean
  reviewCount: number
  /** Id of the first review that no longer matches its fingerprint. */
  brokenAtReviewId: number | null
  latestHash: string
}

export type Material = {
  id: number
  name: string
  price: number
  /** Who buys it. Things the handyman buys are part of the agreed price. */
  buyer: Role
  isBought: boolean
}

export type GuaranteeClaim = {
  id: number
  description: string
  status: 'open' | 'fixed' | 'declined'
  declineReason: string | null
  createdAt: string
}

export type Guarantee = { months: number; endsOn: string; canClaim: boolean; claims: GuaranteeClaim[] }

/** How a handyman keeps the promise. ignored: no answer within 14 days. */
export type GuaranteeRecord = { jobs: number; fixed: number; declined: number; ignored: number }

export type Reminder = {
  id: number
  title: string
  category: Category
  dueDay: string
  months: number
  handymanId: number | null
  handymanName: string | null
  isDue: boolean
}

export type BuildingIssue = {
  id: number
  title: string
  category: Category
  description: string
  createdAt: string
  authorName: string
  isMine: boolean
  /** Neighbours with the same problem. They share the price. */
  supporters: number
  isSupporting: boolean
  status: 'reported' | 'looking' | 'agreed' | 'fixed'
  /** Only for the neighbour who posted the job. */
  jobId: number | null
  startDate: string | null
  price: number | null
  pricePerPerson: number | null
}

export type Building = { name: string; city: City; code: string; members: string[]; issues: BuildingIssue[] }
