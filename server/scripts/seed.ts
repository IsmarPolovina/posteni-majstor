// Fills the database with demo data. WARNING: deletes everything that was there.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import type { Category, City, ProblemReason } from '../../shared/constants.ts'
import { addDays, listDays, toDay, today } from '../../shared/dates.ts'
import { hashPassword } from '../auth.ts'
import { db, resetDatabase, timestamp, transaction } from '../db.ts'
import { saveAddress } from '../services/addresses.ts'
import { addIssue, createBuilding, getBuilding, joinBuilding, linkJob, setSupport } from '../services/buildings.ts'
import { saveMaterials } from '../services/materials.ts'
import { addPhoto, type PhotoOwner } from '../services/photos.ts'
import { addReminder } from '../services/reminders.ts'
import { appendReview } from '../services/reviewChain.ts'
import { saveHandyman } from '../services/saved.ts'

const DEMO_PASSWORD = 'demo1234'
const passwordHash = hashPassword(DEMO_PASSWORD)

let nextPhone = 61100100

// Invented addresses, so the demo never shows where somebody really lives.
const DEMO_ADDRESS = { street: 'Ulica Primjera 12', floor: '3', apartment: '14', note: 'The lift does not work. Ring the bell twice.' }

function addUser(role: string, name: string, email: string, city: City, bio = '', categories: Category[] = []) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO users (role, name, email, phone, password_hash, city, address_id, bio, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(role, name, email, `+387${nextPhone++}`, passwordHash, city, role === 'customer' ? saveAddress(DEMO_ADDRESS) : null, bio, timestamp(-650))
  for (const category of categories) {
    db.prepare('INSERT INTO handyman_categories (user_id, category) VALUES (?, ?)').run(lastInsertRowid, category)
  }
  return Number(lastInsertRowid)
}

// The demo pictures are simple drawings made for this project.
function addDemoPhoto(owner: PhotoOwner, picture: string, kind: 'before' | 'after') {
  addPhoto(owner, kind, readFileSync(join(import.meta.dirname, 'photos', `${picture}-${kind}.jpg`)))
}

/** Older work the handyman added to the profile. */
function addWork(handyman: number, category: Category, title: string, picture: string) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO work_samples (handyman_id, category, title, created_at) VALUES (?, ?, ?, ?)')
    .run(handyman, category, title, timestamp())
  const sampleId = Number(lastInsertRowid)
  addDemoPhoto({ sampleId }, picture, 'before')
  addDemoPhoto({ sampleId }, picture, 'after')
}

// The exact task of each demo job, so the usual price compares similar work.
const DEMO_TASKS: Record<string, string> = {
  'Leaking kitchen pipe': 'Leak repair',
  'New bathroom tap': 'New tap or shower head',
  'Replace a shower head': 'New tap or shower head',
  'Blocked shower drain': 'Blocked drain',
  'Toilet keeps running': 'Toilet repair',
  'Repair a leaking toilet': 'Toilet repair',
  'Washing machine connection': 'Connect a machine',
  'Install a washing machine': 'Connect a machine',
  'Replace bathroom pipes': 'New pipes',
  'Fix a leak under the sink': 'Leak repair',
  'Water under the bathroom sink': 'Leak repair',
  'Yearly boiler service': 'Boiler service',
  'Boiler check for my grandmother': 'Boiler service',
  'Replace two radiators': 'Radiators',
  'Radiator not warming up': 'Radiators',
  'Bleed and balance radiators': 'Radiators',
  'Stove check for my uncle': 'Stove or chimney',
  'Heating for my elderly neighbour': 'Stove or chimney',
  'Replace broken sockets': 'Sockets and switches',
  'Three new sockets': 'Sockets and switches',
  'Broken light switch': 'Sockets and switches',
  'Outdoor lights for the yard': 'Lights',
  'Ceiling lights in two rooms': 'Lights',
  'Lights in the hallway': 'Lights',
  'No light in the stairwell': 'Lights',
  'New lamp and dimmer in the living room': 'Lights',
  'Wiring for a new kitchen': 'New wiring',
  'Replace old fuse box': 'Fuse box',
  'Repaint the hallway': 'One room or hallway',
  'Children room walls': 'One room or hallway',
  'Paint a two-room flat': 'Whole flat',
  'Mould on the bedroom wall': 'Mould treatment',
  'Tiles for a small kitchen wall': 'Wall tiles',
  'Washing machine is flooding the bathroom': 'Washing machine or dishwasher',
  'Dishwasher repair': 'Washing machine or dishwasher',
  'Repair an electric stove': 'Oven or stove',
  'Oven does not heat': 'Oven or stove',
}

type PastJob = {
  /** Name of the drawing in the photos folder. */
  picture?: string
  customer: number
  handyman: number
  category: Category
  city: City
  title: string
  daysAgo: number
  quoted: number
  paid: number | null
  /** What the handyman says, if it differs. Null when they never answered. */
  received?: number | null
  /** Without a rating the job counts as finished but nobody wrote a review. */
  rating?: number
  comment?: string
  problem?: ProblemReason
  customerRating?: number
  customerComment?: string
  reply?: string
  approvedPrice?: { newPrice: number; reason: string }
}

function addPastJob(job: PastJob) {
  const closedAt = timestamp(-job.daysAgo)
  const received = job.received === undefined ? job.paid : job.received
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO jobs (customer_id, category, task, title, description, city, address_id, status,
                         final_price, received_price, payment_status, problem_reason, created_at, finished_at, closed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(
      job.customer,
      job.category,
      DEMO_TASKS[job.title] ?? null,
      job.title,
      `${job.title}. Details agreed with the handyman.`,
      job.city,
      saveAddress(DEMO_ADDRESS),
      job.problem ? 'problem' : 'completed',
      job.paid,
      received,
      received === null ? null : received === job.paid ? 'confirmed' : 'disputed',
      job.problem ?? null,
      timestamp(-job.daysAgo - 5),
      job.problem ? null : closedAt,
      closedAt,
    )
  const jobId = Number(lastInsertRowid)
  const offer = db
    .prepare(
      `INSERT INTO offers (job_id, handyman_id, price, start_date, days, message, created_at)
       VALUES (?, ?, ?, ?, 1, ?, ?)`,
    )
    .run(jobId, job.handyman, job.quoted, toDay(closedAt), 'I can do this, materials are included.', timestamp(-job.daysAgo - 4))
  db.prepare('UPDATE jobs SET accepted_offer_id = ? WHERE id = ?').run(offer.lastInsertRowid, jobId)

  if (job.picture) {
    addDemoPhoto({ jobId }, job.picture, 'before')
    addDemoPhoto({ jobId }, job.picture, 'after')
  }

  if (job.approvedPrice) {
    addPriceChange(jobId, job.approvedPrice.newPrice, job.approvedPrice.reason, 'approved', job.daysAgo + 1)
  }

  if (!job.rating && !job.customerRating) return
  if (job.rating && job.comment) {
    const review = { jobId, authorId: job.customer, subjectId: job.handyman, rating: job.rating, comment: job.comment }
    appendReview(review, closedAt)
  }
  if (job.reply) {
    const reviewId = Number(db.prepare('SELECT MAX(id) AS id FROM reviews').get()?.id)
    db.prepare('INSERT INTO review_replies (review_id, text, created_at) VALUES (?, ?, ?)').run(
      reviewId,
      job.reply,
      closedAt,
    )
  }
  appendReview(
    {
      jobId,
      authorId: job.handyman,
      subjectId: job.customer,
      rating: job.customerRating ?? 5,
      comment: job.customerComment ?? 'Clear description of the job and paid on time.',
    },
    closedAt,
  )
}

function addPriceChange(jobId: number, newPrice: number, reason: string, status: string, daysAgo: number) {
  db.prepare('INSERT INTO price_changes (job_id, new_price, reason, status, created_at) VALUES (?, ?, ?, ?, ?)').run(
    jobId,
    newPrice,
    reason,
    status,
    timestamp(-daysAgo),
  )
}

type OpenJob = {
  customer: number
  category: Category
  city: City
  title: string
  description: string
  picture: string
  urgentBonus?: number
}

function addOpenJob(job: OpenJob) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO jobs (customer_id, category, task, title, description, city, address_id, urgent_bonus, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(job.customer, job.category, DEMO_TASKS[job.title] ?? null, job.title, job.description, job.city, saveAddress(DEMO_ADDRESS), job.urgentBonus ?? null, timestamp(job.urgentBonus ? -0.05 : -1))
  const jobId = Number(lastInsertRowid)
  addDemoPhoto({ jobId }, job.picture, 'before')
  return jobId
}

/** startsIn is the number of days from today. */
function addOffer(jobId: number, handyman: number, price: number, startsIn: number, days: number, message: string) {
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO offers (job_id, handyman_id, price, start_date, days, message, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(jobId, handyman, price, addDays(today(), startsIn), days, message, timestamp(-0.5))
  return lastInsertRowid
}

type BookedJob = OpenJob & { handyman: number; price: number; startsIn: number; days: number }

function addBookedJob({ handyman, price, startsIn, days, ...job }: BookedJob) {
  const jobId = addOpenJob(job)
  const offerId = addOffer(jobId, handyman, price, startsIn, days, 'I can do this, materials are included.')
  db.prepare(`UPDATE jobs SET status = 'in_progress', accepted_offer_id = ? WHERE id = ?`).run(offerId, jobId)
  return jobId
}

/** Older jobs without reviews, so the earnings chart has a history. */
function addHistory(handyman: number, customers: number[], city: City, work: [Category, string, number, string?][], count: number) {
  for (let index = 0; index < count; index++) {
    const [category, title, basePrice, picture] = work[index % work.length]
    const price = basePrice + (index % 5) * 10
    addPastJob({
      customer: customers[index % customers.length],
      handyman,
      category,
      city,
      title,
      daysAgo: 6 + index * 13 + (index % 3) * 4,
      quoted: price,
      paid: price,
      picture,
    })
  }
}

resetDatabase()

transaction(() => {
  const amra = addUser('customer', 'Amra Hodžić', 'amra@demo.ba', 'Sarajevo')
  const marko = addUser('customer', 'Marko Perić', 'marko@demo.ba', 'Mostar')
  const jelena = addUser('customer', 'Jelena Savić', 'jelena@demo.ba', 'Banja Luka')
  const tarik = addUser('customer', 'Tarik Begić', 'tarik@demo.ba', 'Zenica')

  const emir = addUser('handyman', 'Emir Kovač', 'emir@demo.ba', 'Sarajevo',
    'Plumber for 14 years. I send a written price before I start and I clean up after myself.', ['Plumbing', 'Heating'])
  const goran = addUser('handyman', 'Goran Ilić', 'goran@demo.ba', 'Banja Luka',
    'Licensed electrician. Fuse boxes, sockets, lighting and small emergency repairs.', ['Electrical', 'Appliance repair'])
  const ivan = addUser('handyman', 'Ivan Marić', 'ivan@demo.ba', 'Mostar',
    'Painting and tiling for flats and houses. Happy to help with colours.', ['Painting', 'Tiling'])
  const senad = addUser('handyman', 'Senad Delić', 'senad@demo.ba', 'Sarajevo',
    'All kinds of repairs, fast and cheap. Call me any time.', ['Plumbing', 'Electrical', 'Other'])
  const dino = addUser('handyman', 'Dino Suljić', 'dino@demo.ba', 'Tuzla',
    'Carpenter. Doors, kitchens and custom shelves made in my own workshop.', ['Carpentry', 'Roofing'])
  // Nedim has no jobs yet and shows how a new profile looks.
  const nedim = addUser('handyman', 'Nedim Alić', 'nedim@demo.ba', 'Zenica',
    'New here. I do moving, assembly and small jobs around the house.', ['Moving', 'Other'])

  // Emir: long and honest record.
  addPastJob({ customer: amra, handyman: emir, category: 'Plumbing', city: 'Sarajevo', title: 'Leaking kitchen pipe', daysAgo: 120, quoted: 80, paid: 80, rating: 5, comment: 'Came on time, fixed it in an hour and charged exactly what he said.' })
  addPastJob({ customer: tarik, handyman: emir, category: 'Heating', city: 'Zenica', title: 'Radiator not warming up', picture: 'radiator', daysAgo: 95, quoted: 120, paid: 120, rating: 5, comment: 'Explained the problem before doing anything. Warm again.' })
  addPastJob({ customer: marko, handyman: emir, category: 'Plumbing', city: 'Mostar', title: 'New bathroom tap', daysAgo: 70, quoted: 60, paid: 65, rating: 4, comment: 'Good work, arrived half an hour late but called ahead.' })
  addPastJob({ customer: amra, handyman: emir, category: 'Plumbing', city: 'Sarajevo', title: 'Blocked shower drain', picture: 'drain', daysAgo: 40, quoted: 50, paid: 50, rating: 5, comment: 'Second time I hired him, just as good as the first.' })
  addPastJob({ customer: tarik, handyman: emir, category: 'Heating', city: 'Zenica', title: 'Boiler check for my grandmother', picture: 'boiler', daysAgo: 30, quoted: 40, paid: 40, rating: 5, comment: 'Patient with my grandmother and explained everything twice. Thank you.' })

  // Goran and Ivan: good, with small flaws.
  addPastJob({ customer: jelena, handyman: goran, category: 'Electrical', city: 'Banja Luka', title: 'Replace old fuse box', picture: 'fusebox', daysAgo: 80, quoted: 250, paid: 250, rating: 5, comment: 'Very professional, gave me a list of every part he used.' })
  addPastJob({ customer: tarik, handyman: goran, category: 'Electrical', city: 'Zenica', title: 'Three new sockets', picture: 'socket', daysAgo: 60, quoted: 90, paid: 130, rating: 4, comment: 'He found a burnt cable, showed it to me and asked before replacing it. Fair.', approvedPrice: { newPrice: 130, reason: 'The cable behind the wall is burnt and needs replacing.' } })
  addPastJob({ customer: amra, handyman: goran, category: 'Electrical', city: 'Sarajevo', title: 'Ceiling lights in two rooms', daysAgo: 25, quoted: 110, paid: 110, rating: 5, comment: 'Quick and careful, and the price stayed the same.' })
  addPastJob({ customer: marko, handyman: ivan, category: 'Painting', city: 'Mostar', title: 'Paint a two-room flat', picture: 'paint', daysAgo: 90, quoted: 400, paid: 400, rating: 5, comment: 'Clean edges, covered all the furniture, finished a day early.' })
  addPastJob({ customer: amra, handyman: ivan, category: 'Painting', city: 'Sarajevo', title: 'Repaint the hallway', daysAgo: 50, quoted: 150, paid: 180, rating: 3, comment: 'Looks nice, but the price went up because of extra paint.', reply: 'The wall needed a third coat. I should have told you before buying the paint.' })
  addPastJob({ customer: jelena, handyman: ivan, category: 'Painting', city: 'Banja Luka', title: 'Children room walls', daysAgo: 35, quoted: 180, paid: 180, rating: 5, comment: 'Kids love it. Friendly and tidy.' })

  // Senad: the kind of handyman this platform exposes.
  addPastJob({ customer: amra, handyman: senad, category: 'Plumbing', city: 'Sarajevo', title: 'Toilet keeps running', picture: 'toilet', daysAgo: 75, quoted: 40, paid: 120, received: null, rating: 1, comment: 'Said 40 KM, asked for 120 when he was done and would not leave until I paid.' })
  addPastJob({ customer: tarik, handyman: senad, category: 'Electrical', city: 'Zenica', title: 'Broken light switch', daysAgo: 55, quoted: 30, paid: null, rating: 1, comment: 'Took money for parts and never came back.', problem: 'no_show' })
  addPastJob({ customer: marko, handyman: senad, category: 'Plumbing', city: 'Mostar', title: 'Washing machine connection', picture: 'washer', daysAgo: 20, quoted: 50, paid: 50, rating: 3, comment: 'It works, but he left a mess behind.' })

  addPastJob({ customer: jelena, handyman: dino, category: 'Carpentry', city: 'Tuzla', title: 'Custom bookshelf', picture: 'shelf', daysAgo: 45, quoted: 320, paid: 320, rating: 5, comment: 'Beautiful shelf and exactly the size we needed.' })
  addPastJob({ customer: marko, handyman: dino, category: 'Carpentry', city: 'Mostar', title: 'Door does not close', picture: 'door', daysAgo: 28, quoted: 45, paid: 45, rating: 4, comment: 'Fixed quickly. Would call him again.' })

  // More of the country, so the map is not empty.
  const lejla = addUser('handyman', 'Lejla Mujić', 'lejla@demo.ba', 'Sarajevo',
    'Tiling and painting. I send photos of every step so you always know what is happening.', ['Tiling', 'Painting'])
  const adnan = addUser('handyman', 'Adnan Hadžić', 'adnan@demo.ba', 'Bihać',
    'Heating systems and stoves. I check older heaters carefully before winter.', ['Heating', 'Plumbing'])
  const petar = addUser('handyman', 'Petar Jović', 'petar@demo.ba', 'Bijeljina',
    'Roof repairs, gutters and insulation. I only work with a written price.', ['Roofing', 'Carpentry'])
  const mirza = addUser('handyman', 'Mirza Osmanović', 'mirza@demo.ba', 'Brčko',
    'I repair washing machines, ovens and fridges. If I cannot fix it, you pay nothing.', ['Appliance repair', 'Electrical'])
  const nikola = addUser('handyman', 'Nikola Vuković', 'nikola@demo.ba', 'Trebinje',
    'Stone, tiles and small building work in Trebinje and the area around it.', ['Tiling', 'Other'])

  addPastJob({ customer: amra, handyman: lejla, category: 'Tiling', city: 'Sarajevo', title: 'New bathroom floor', picture: 'floor', daysAgo: 65, quoted: 280, paid: 280, rating: 5, comment: 'Sent me photos every evening. The floor is perfectly level.' })
  addPastJob({ customer: tarik, handyman: lejla, category: 'Painting', city: 'Zenica', title: 'Mould on the bedroom wall', picture: 'wall', daysAgo: 38, quoted: 140, paid: 140, rating: 5, comment: 'Treated the mould first instead of just painting over it.' })
  addPastJob({ customer: marko, handyman: lejla, category: 'Tiling', city: 'Mostar', title: 'Cracked balcony tiles', picture: 'terrace', daysAgo: 22, quoted: 120, paid: 120, rating: 5, comment: 'Careful work and honest advice about what can wait.' })
  addPastJob({ customer: tarik, handyman: adnan, category: 'Heating', city: 'Bihać', title: 'Stove check for my uncle', picture: 'stove', daysAgo: 58, quoted: 50, paid: 50, rating: 5, comment: 'Found a dangerous leak and fixed it the same day.' })
  addPastJob({ customer: jelena, handyman: adnan, category: 'Heating', city: 'Prijedor', title: 'Bleed and balance radiators', picture: 'radiator', daysAgo: 33, quoted: 70, paid: 70, rating: 4, comment: 'Works well now. He came a day later than planned.' })
  addPastJob({ customer: jelena, handyman: petar, category: 'Roofing', city: 'Bijeljina', title: 'Leaking roof after a storm', picture: 'roof', daysAgo: 48, quoted: 350, paid: 350, rating: 5, comment: 'Dry since then. The written price was the final price.' })
  addPastJob({ customer: marko, handyman: mirza, category: 'Appliance repair', city: 'Brčko', title: 'Oven does not heat', picture: 'oven', daysAgo: 42, quoted: 60, paid: 60, rating: 4, comment: 'Had the right part with him and explained the fault.' })
  addPastJob({ customer: marko, handyman: nikola, category: 'Tiling', city: 'Trebinje', title: 'Terrace tiles', picture: 'terrace', daysAgo: 52, quoted: 260, paid: 275, rating: 4, comment: 'Nice result, slightly over the price because of transport.' })

  // Damir: a customer who promises one price and pays another. One dispute would
  // prove nothing, but four different handymen tell the same story.
  const damir = addUser('customer', 'Damir Kolar', 'damir@demo.ba', 'Sarajevo')
  addPastJob({ customer: damir, handyman: ivan, category: 'Painting', city: 'Mostar', title: 'Paint two bedrooms', daysAgo: 88, quoted: 200, paid: 200, received: 120, customerRating: 1, customerComment: 'He gave me 120 KM in an envelope and told me to count it at home.' })
  addPastJob({ customer: damir, handyman: adnan, category: 'Heating', city: 'Sarajevo', title: 'New thermostat', daysAgo: 64, quoted: 90, paid: 90 })
  addPastJob({ customer: damir, handyman: lejla, category: 'Tiling', city: 'Sarajevo', title: 'Tiles behind the stove', daysAgo: 47, quoted: 150, paid: 150, received: 100, customerRating: 2, customerComment: 'Friendly until it was time to pay. 50 KM are still missing.' })
  addPastJob({ customer: damir, handyman: mirza, category: 'Appliance repair', city: 'Sarajevo', title: 'Dishwasher repair', daysAgo: 31, quoted: 80, paid: 80, received: 0, customerRating: 1, customerComment: 'Promised a bank transfer that never arrived.' })
  addPastJob({ customer: damir, handyman: adnan, category: 'Plumbing', city: 'Sarajevo', title: 'Replace a shower head', daysAgo: 18, quoted: 40, paid: 40, received: 20, customerRating: 2, customerComment: 'Paid half and stopped answering the phone.' })

  // Damir was also not home when Adnan came.
  addPastJob({ customer: damir, handyman: adnan, category: 'Heating', city: 'Sarajevo', title: 'Second thermostat', daysAgo: 16, quoted: 70, paid: null, problem: 'nobody_home', customerRating: 1, customerComment: 'I drove for an hour and nobody opened the door.' })

  // Work in progress with an open price request, ready for the live demo.
  const lamp = addOpenJob({ customer: jelena, category: 'Electrical', city: 'Banja Luka', title: 'New lamp and dimmer in the living room', picture: 'lamp', description: 'I bought a lamp and a dimmer switch. The old lamp needs to come down and the new one needs connecting.' })
  const lampOffer = addOffer(lamp, goran, 70, 0, 1, 'I can do both in one visit.')
  saveMaterials(Number(lampOffer), [{ name: 'Cable, 5 m', price: 10 }, { name: 'Ceiling hook', price: 6 }])
  db.prepare(`UPDATE jobs SET status = 'in_progress', accepted_offer_id = (SELECT id FROM offers WHERE job_id = ?) WHERE id = ?`).run(lamp, lamp)
  addPriceChange(lamp, 95, 'The old switch box is cracked. A new one with fitting costs 25 KM more.', 'pending', 0.1)

  addHistory(emir, [amra, tarik, marko], 'Sarajevo', [
    ['Plumbing', 'Replace bathroom pipes', 160, 'sink'],
    ['Plumbing', 'Fix a leak under the sink', 60, 'sink'],
    ['Heating', 'Yearly boiler service', 80, 'boiler'],
    ['Plumbing', 'Install a washing machine', 45, 'washer'],
    ['Heating', 'Replace two radiators', 220, 'radiator'],
    ['Plumbing', 'Repair a leaking toilet', 55, 'toilet'],
  ], 46)
  addHistory(goran, [jelena, tarik], 'Banja Luka', [
    ['Electrical', 'Wiring for a new kitchen', 260],
    ['Electrical', 'Replace broken sockets', 50, 'socket'],
    ['Appliance repair', 'Repair an electric stove', 70, 'oven'],
    ['Electrical', 'Outdoor lights for the yard', 130],
  ], 38)

  // Good handymen are booked for weeks. This fills their calendars.
  addBookedJob({ customer: marko, handyman: emir, category: 'Heating', city: 'Sarajevo', title: 'New boiler', picture: 'boiler', description: 'Remove the old boiler and connect the new one.', price: 380, startsIn: 0, days: 4 })
  addBookedJob({ customer: tarik, handyman: emir, category: 'Plumbing', city: 'Zenica', title: 'Pipes for a new bathroom', picture: 'sink', description: 'All water and waste pipes for a new bathroom.', price: 900, startsIn: 4, days: 7 })
  addBookedJob({ customer: jelena, handyman: emir, category: 'Heating', city: 'Sarajevo', title: 'Floor heating', picture: 'floor', description: 'Floor heating for a flat with three rooms.', price: 750, startsIn: 11, days: 5 })
  addBookedJob({ customer: marko, handyman: emir, category: 'Plumbing', city: 'Sarajevo', title: 'Kitchen connections', picture: 'kitchen', description: 'Connect the sink and the dishwasher in a new kitchen.', price: 140, startsIn: 19, days: 2 })
  addBookedJob({ customer: marko, handyman: lejla, category: 'Tiling', city: 'Mostar', title: 'Tiles for a whole house', picture: 'floor', description: 'Floor tiles for the ground floor and the stairs.', price: 1900, startsIn: 0, days: 14 })
  addBookedJob({ customer: tarik, handyman: lejla, category: 'Painting', city: 'Zenica', title: 'Paint a four-room flat', picture: 'paint', description: 'Four rooms, a hallway and all the ceilings.', price: 850, startsIn: 14, days: 10 })
  addBookedJob({ customer: tarik, handyman: goran, category: 'Electrical', city: 'Zenica', title: 'Lights in a shop', picture: 'lamp', description: 'Twelve ceiling lights and two new switches.', price: 340, startsIn: 3, days: 2 })
  addBookedJob({ customer: amra, handyman: dino, category: 'Carpentry', city: 'Tuzla', title: 'Built-in wardrobe', picture: 'wardrobe', description: 'A wardrobe for the whole bedroom wall.', price: 980, startsIn: 1, days: 9 })
  addBookedJob({ customer: jelena, handyman: petar, category: 'Roofing', city: 'Bijeljina', title: 'New gutters', picture: 'roof', description: 'Replace the gutters around the whole house.', price: 420, startsIn: 0, days: 5 })
  for (const day of listDays(addDays(today(), 6), 2)) {
    db.prepare('INSERT INTO days_off (handyman_id, day) VALUES (?, ?)').run(goran, day)
  }

  addWork(emir, 'Plumbing', 'New toilet in a family house', 'toilet')
  addWork(emir, 'Plumbing', 'Washing machine moved to the hallway', 'washer')
  addWork(goran, 'Appliance repair', 'Oven with a new heating element', 'oven')
  addWork(goran, 'Electrical', 'Hanging lamp above a sofa', 'lamp')
  addWork(ivan, 'Tiling', 'Bathroom floor in two colours', 'floor')
  addWork(ivan, 'Painting', 'Damp wall cleaned and painted', 'wall')
  addWork(dino, 'Roofing', 'Roof of an old family house', 'roof')
  addWork(dino, 'Carpentry', 'White wardrobe made to measure', 'wardrobe')
  addWork(nedim, 'Moving', 'Wardrobe moved to a new flat', 'wardrobe')
  addWork(nedim, 'Other', 'Bookshelf assembled in an afternoon', 'shelf')
  addWork(lejla, 'Tiling', 'Kitchen wall with green tiles', 'kitchen')
  addWork(adnan, 'Plumbing', 'New pipe under a sink', 'sink')
  addWork(adnan, 'Heating', 'New boiler for a flat', 'boiler')
  addWork(petar, 'Carpentry', 'New front door', 'door')
  addWork(mirza, 'Appliance repair', 'Leaking washing machine', 'washer')
  addWork(mirza, 'Electrical', 'Burnt socket replaced', 'socket')
  addWork(nikola, 'Tiling', 'Tiled bathroom floor', 'floor')

  // Amra already has good news. Jelena gets hers live: Goran is told to be free
  // tomorrow, and as soon as he finishes her lamp he is free today.
  saveHandyman(amra, emir, addDays(today(), 30))
  saveHandyman(amra, lejla, addDays(today(), 24))
  saveHandyman(amra, dino, null)
  saveHandyman(jelena, goran, addDays(today(), 1))
  saveHandyman(marko, emir, addDays(today(), 16))

  // Open jobs.
  addOpenJob({ customer: damir, category: 'Electrical', city: 'Sarajevo', title: 'Lights in the hallway', picture: 'lamp', description: 'Two ceiling lights in the hallway need to be connected. I pay well and in cash.' })
  const sink = addOpenJob({ customer: amra, category: 'Plumbing', city: 'Sarajevo', title: 'Water under the bathroom sink', picture: 'sink', description: 'There is a small puddle under the sink every morning. The pipe looks old. I am home after 16:00.' })
  const sinkOffer = addOffer(sink, emir, 80, 16, 1, 'Sounds like a worn seal. I am booked for two weeks, so put a bucket under it for now.')
  saveMaterials(Number(sinkOffer), [{ name: 'Seal set', price: 8 }, { name: 'New drain pipe', price: 14 }])
  addOffer(sink, senad, 30, 0, 1, 'Cheap and fast, I can come today.')
  const kitchen = addOpenJob({ customer: marko, category: 'Tiling', city: 'Mostar', title: 'Tiles for a small kitchen wall', picture: 'kitchen', description: 'About 4 square metres above the counter. I already bought the tiles, I need someone to install them.' })
  addOffer(kitchen, ivan, 160, 8, 1, 'I can do this in one day, glue and grout included.')
  const power = addOpenJob({ customer: jelena, category: 'Electrical', city: 'Banja Luka', title: 'Half of the flat has no power', picture: 'socket', description: 'Since yesterday the sockets in the kitchen and living room do not work. The fuses look fine.' })
  addOpenJob({ customer: tarik, category: 'Heating', city: 'Zenica', title: 'Heating for my elderly neighbour', picture: 'stove', description: 'My neighbour is 81 and lives alone on a small pension. Her stove pipe is loose and the room fills with smoke.' })
  addOpenJob({ customer: jelena, category: 'Appliance repair', city: 'Banja Luka', title: 'Washing machine is flooding the bathroom', picture: 'washer', urgentBonus: 40, description: 'Water runs out of the hose and I had to turn off the main valve. We have no water in the flat until this is fixed.' })
  addOpenJob({ customer: tarik, category: 'Moving', city: 'Zenica', title: 'Move a wardrobe to the third floor', picture: 'wardrobe', description: 'One large wardrobe, no lift in the building. Two people would be best.' })

  // Senad accepted a job and cancelled on the day, so it is open again.
  db.prepare('INSERT INTO cancellations (job_id, handyman_id, reason, is_late, created_at) VALUES (?, ?, ?, 1, ?)').run(
    power, senad, 'I found a better paid job.', timestamp(-0.3))

  // Jelena sees a new day suggested by Goran for a job in progress.
  db.prepare(
    `INSERT INTO day_changes (job_id, proposed_by, old_day, new_day, status, created_at)
     VALUES (?, 'handyman', ?, ?, 'pending', ?)`,
  ).run(lamp, today(), addDays(today(), 1), timestamp(-0.05))

  // Who gives a guarantee. Emir came back when he was asked, Ivan did not.
  const giveGuarantee = db.prepare('UPDATE offers SET guarantee_months = ? WHERE handyman_id = ?')
  giveGuarantee.run(12, emir)
  giveGuarantee.run(12, goran)
  giveGuarantee.run(6, lejla)
  giveGuarantee.run(6, ivan)
  const addClaim = db.prepare(
    `INSERT INTO guarantee_claims (job_id, description, status, created_at)
     SELECT id, ?, ?, ? FROM jobs WHERE title = ?`,
  )
  addClaim.run('The drain is slow again after two weeks.', 'fixed', timestamp(-20), 'Blocked shower drain')
  addClaim.run('The paint is peeling next to the door.', 'open', timestamp(-25), 'Repaint the hallway')

  addReminder(amra, { title: 'Boiler service', category: 'Heating', dueDay: addDays(today(), 8), months: 12, handymanId: emir })
  addReminder(amra, { title: 'AC cleaning before summer', category: 'Appliance repair', dueDay: addDays(today(), 130), months: 12, handymanId: mirza })

  // A building with three neighbours: one new problem and one that is almost solved.
  const selma = addUser('customer', 'Selma Karić', 'selma@demo.ba', 'Sarajevo')
  const kenan = addUser('customer', 'Kenan Babić', 'kenan@demo.ba', 'Sarajevo')
  createBuilding(amra, 'Ulica Primjera 12', 'Sarajevo')
  const { code } = getBuilding(amra)!
  for (const neighbour of [selma, kenan]) joinBuilding(neighbour, code)
  const light = addIssue(selma, { title: 'No light in the stairwell', category: 'Electrical', description: 'The light between the second and third floor is broken. Somebody will fall down.' })
  for (const neighbour of [amra, kenan]) setSupport(neighbour, light, true)
  linkJob(light, addBookedJob({ customer: selma, handyman: mirza, category: 'Electrical', city: 'Sarajevo', title: 'No light in the stairwell', picture: 'lamp', description: 'The light between the second and third floor is broken.', price: 90, startsIn: 2, days: 1 }))
  const intercom = addIssue(kenan, { title: 'The intercom does not work', category: 'Electrical', description: 'You cannot hear anybody, and the door does not open from the flats.' })
  setSupport(selma, intercom, true)
})

console.log(`Demo data is ready. Every account uses the password "${DEMO_PASSWORD}".`)
console.log('Customer: amra@demo.ba   Handyman: emir@demo.ba')
