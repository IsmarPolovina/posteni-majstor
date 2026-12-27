// Plays through the app over real HTTP, using an empty in-memory database.
import assert from 'node:assert/strict'
import type { AddressInfo } from 'node:net'
import { after, before, test } from 'node:test'

process.env.DB_PATH = ':memory:'
const { addDays, today } = await import('../../shared/dates.ts')
const { app } = await import('../app.ts')
const { db, timestamp } = await import('../db.ts')
const { completeForgottenJobs } = await import('../services/jobs.ts')

const server = app.listen(0)
let baseUrl = ''
before(() => {
  baseUrl = `http://localhost:${(server.address() as AddressInfo).port}/api`
})
after(() => server.close())

/** A browser with its own cookies. */
class Browser {
  cookies = new Map<string, string>()

  async call(method: string, path: string, body?: object) {
    const response = await fetch(baseUrl + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        Cookie: [...this.cookies].map(([key, value]) => `${key}=${value}`).join('; '),
      },
      body: body && JSON.stringify(body),
    })
    for (const cookie of response.headers.getSetCookie()) {
      const [key, value] = cookie.split(';')[0].split('=')
      this.cookies.set(key, value)
    }
    const text = await response.text()
    return { status: response.status, data: text ? JSON.parse(text) : null }
  }

  get = (path: string) => this.call('GET', path)
  post = (path: string, body: object = {}) => this.call('POST', path, body)
}

let counter = 0
const address = { street: 'Test Street 1', floor: '2', apartment: '5', note: '' }

async function register(role: 'customer' | 'handyman', browser = new Browser()) {
  counter += 1
  const { status, data } = await browser.post('/auth/register', {
    role,
    name: `Person ${counter}`,
    email: `person${counter}@test.ba`,
    phone: `061 ${100000 + counter}`,
    password: 'test-password',
    city: 'Sarajevo',
    bio: 'I repair things for a living.',
    categories: ['Plumbing'],
    address,
  })
  assert.equal(status, 201)
  return { browser, id: data.id as number }
}

type Person = Awaited<ReturnType<typeof register>>

const offerFor = (price: number, startsIn = 0, days = 1) => ({
  price,
  startDate: addDays(today(), startsIn),
  days,
  message: 'I can do this job.',
})

async function startJob(customer: Person, handyman: Person, price = 100) {
  const created = await customer.browser.post('/jobs', {
    title: 'Leaking pipe',
    description: 'The pipe in the kitchen is leaking.',
    category: 'Plumbing',
    city: 'Sarajevo',
    address,
  })
  assert.equal(created.status, 201)
  const jobId: number = created.data.id
  const offer = await handyman.browser.post(`/jobs/${jobId}/offers`, offerFor(price))
  assert.equal(offer.status, 201)
  const { data: job } = await customer.browser.get(`/jobs/${jobId}`)
  const accepted = await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })
  assert.equal(accepted.status, 204)
  return jobId
}

/** The first bytes are what the server uses to recognise a JPEG. */
function uploadJpeg(person: Person, path: string, bytes = [0xff, 0xd8, 0xff, 0]) {
  return fetch(baseUrl + path, {
    method: 'POST',
    headers: { 'Content-Type': 'image/jpeg', Cookie: `session=${person.browser.cookies.get('session')}` },
    body: new Uint8Array(bytes),
  })
}

/** The customer closes the job, then the handyman says what they received. */
async function payJob(customer: Person, handyman: Person, jobId: number, paid: number, received: number, extra = {}) {
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: paid })
  const answer = await handyman.browser.post(`/jobs/${jobId}/payment`, { receivedPrice: received, ...extra })
  assert.equal(answer.status, 204)
}

const paymentState = async (person: Person, jobId: number) => (await person.browser.get(`/jobs/${jobId}`)).data.paymentState

const review = (rating: number) => ({ rating, comment: 'This is an honest comment.' })
const profile = async (id: number) => (await new Browser().get(`/handymen/${id}`)).data

test('review stays hidden until both sides have written one', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)

  assert.equal((await customer.browser.post(`/jobs/${jobId}/reviews`, review(5))).status, 409, 'job is not done')
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })).status, 403)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 105 })).status, 204)

  assert.equal((await customer.browser.post(`/jobs/${jobId}/reviews`, review(2))).status, 201)
  assert.equal((await profile(handyman.id)).reviews.length, 0)
  assert.equal((await handyman.browser.get(`/jobs/${jobId}`)).data.reviewsPublished, false)

  assert.equal((await handyman.browser.post(`/jobs/${jobId}/reviews`, review(4))).status, 201)
  await handyman.browser.post(`/jobs/${jobId}/payment`, { receivedPrice: 105 })
  const { reviews, reputation } = await profile(handyman.id)
  assert.equal(reviews.length, 1)
  assert.equal(reviews[0].rating, 2)
  assert.equal(reputation.priceHonesty, 100, '105 for a 100 quote is within tolerance')
})

test('hidden review is published when the review window ends', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })
  await customer.browser.post(`/jobs/${jobId}/reviews`, review(1))

  db.prepare('UPDATE jobs SET closed_at = ? WHERE id = ?').run(timestamp(-15), jobId)
  assert.equal((await profile(handyman.id)).reviews.length, 1)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/reviews`, review(1))).status, 409, 'too late for revenge')
})

test('strangers cannot review and nobody can review twice', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const stranger = await register('customer')
  const jobId = await startJob(customer, handyman)
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })

  assert.equal((await new Browser().post(`/jobs/${jobId}/reviews`, review(5))).status, 401)
  assert.equal((await stranger.browser.post(`/jobs/${jobId}/reviews`, review(5))).status, 403)
  assert.equal((await stranger.browser.get(`/jobs/${jobId}`)).status, 403, 'job details are private')
  assert.equal((await customer.browser.post(`/jobs/${jobId}/reviews`, review(5))).status, 201)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/reviews`, review(5))).status, 409)
})

test('a handyman who reviews himself from a second account gains nothing', async () => {
  const browser = new Browser()
  const customer = await register('customer', browser)
  const handyman = await register('handyman')
  // The handyman logs in once from the browser the "customer" uses.
  const jobId = await startJob(customer, handyman)
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })
  await customer.browser.post(`/jobs/${jobId}/reviews`, review(5))
  await handyman.browser.post(`/jobs/${jobId}/reviews`, review(5))
  await browser.post('/auth/login', { email: `person${counter}@test.ba`, password: 'test-password' })

  const { reviews, reputation } = await profile(handyman.id)
  assert.equal(reviews[0].weight, 0)
  assert.equal(reputation.score, null)
})

/** Plays a whole job where both sides give 5 stars. */
async function finishJobWithReviews(customer: Person, handyman: Person) {
  const jobId = await startJob(customer, handyman)
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })
  for (const person of [customer, handyman]) {
    assert.equal((await person.browser.post(`/jobs/${jobId}/reviews`, review(5))).status, 201)
  }
}

test('a fake handyman in the same browser does not make a reviewer look experienced', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  await finishJobWithReviews(customer, handyman)
  const getWeight = async () => (await profile(handyman.id)).reviews[0].weight
  assert.equal(await getWeight(), 0.5, 'has only reviewed one person')

  const sameBrowser = new Browser()
  sameBrowser.cookies.set('device', customer.browser.cookies.get('device')!)
  await finishJobWithReviews(customer, await register('handyman', sameBrowser))
  assert.equal(await getWeight(), 0.5, 'a person on the same device does not count')

  await finishJobWithReviews(customer, await register('handyman'))
  assert.equal(await getWeight(), 1, 'a person on another device counts')
})

test('customer can review a handyman who never showed up', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/report`, { reason: 'no_show' })).status, 204)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/reviews`, review(1))).status, 201)
  assert.equal((await profile(handyman.id)).reputation.reliability.noShows, 1)
})

test('an overcharged customer is not blamed for the price', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman, 40)
  await payJob(customer, handyman, jobId, 120, 120)
  assert.equal((await profile(handyman.id)).reputation.priceHonesty, 0)
  const { data: job } = await customer.browser.get(`/jobs/${jobId}`)
  assert.equal(job.customer.reputation.priceHonesty, null)
})

test('a higher price needs the approval of the customer', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman, 100)
  const change = { newPrice: 150, reason: 'The pipe behind the wall is broken too.' }
  const agreedPrice = async () => (await customer.browser.get(`/jobs/${jobId}`)).data.agreedPrice

  assert.equal((await customer.browser.post(`/jobs/${jobId}/price-changes`, change)).status, 403)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/price-changes`, change)).status, 201)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/price-changes`, change)).status, 409, 'one at a time')
  assert.equal(await agreedPrice(), 100, 'a request alone changes nothing')

  const answer = `/jobs/${jobId}/price-changes/answer`
  assert.equal((await handyman.browser.post(answer, { isApproved: true })).status, 403, 'cannot approve himself')
  assert.equal((await customer.browser.post(answer, { isApproved: false })).status, 204)
  assert.equal(await agreedPrice(), 100)

  await handyman.browser.post(`/jobs/${jobId}/price-changes`, change)
  await customer.browser.post(answer, { isApproved: true })
  assert.equal(await agreedPrice(), 150)

  await payJob(customer, handyman, jobId, 150, 150)
  const { reputation } = await profile(handyman.id)
  assert.equal(reputation.priceHonesty, 100)
  assert.equal(reputation.raisedPriceJobs, 1)
})

test('photos must be JPEG and are private while the work is going on', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)
  const path = `/jobs/${jobId}/photos`

  assert.equal((await uploadJpeg(handyman, path, [1, 2, 3, 4])).status, 400, 'not a JPEG')
  assert.equal((await uploadJpeg(customer, path)).status, 403, 'too late for a before photo')
  assert.equal((await uploadJpeg(handyman, path)).status, 201)

  const { photos } = (await customer.browser.get(`/jobs/${jobId}`)).data
  assert.equal(photos[0].kind, 'after')
  assert.equal((await fetch(`${baseUrl}/photos/${photos[0].id}`)).status, 404, 'strangers see nothing')

  const remove = (person: Person) => person.browser.post(`${path}/${photos[0].id}/remove`)
  assert.equal((await remove(customer)).status, 403, 'not their photo')
  assert.equal((await remove(handyman)).status, 204)
  assert.equal((await customer.browser.get(`/jobs/${jobId}`)).data.photos.length, 0)
  await uploadJpeg(handyman, path)
  const [proof] = (await customer.browser.get(`/jobs/${jobId}`)).data.photos
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 100 })
  assert.equal((await handyman.browser.post(`${path}/${proof.id}/remove`)).status, 403, 'photos stay after the job')
})

test('customer cannot block reviews by ignoring a finished job', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)
  await handyman.browser.post(`/jobs/${jobId}/finish`)
  completeForgottenJobs()
  assert.equal((await handyman.browser.get(`/jobs/${jobId}`)).data.status, 'in_progress')

  db.prepare('UPDATE jobs SET finished_at = ? WHERE id = ?').run(timestamp(-8), jobId)
  completeForgottenJobs()
  assert.equal((await handyman.browser.get(`/jobs/${jobId}`)).data.canReview, true)
})

test('phone numbers and offers stay private until an offer is accepted', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const rival = await register('handyman')
  const { data } = await customer.browser.post('/jobs', {
    title: 'Leaking pipe',
    description: 'The pipe in the kitchen is leaking.',
    category: 'Plumbing',
    city: 'Sarajevo',
    address,
  })
  await handyman.browser.post(`/jobs/${data.id}/offers`, offerFor(50))

  const seenByRival = (await rival.browser.get(`/jobs/${data.id}`)).data
  assert.deepEqual(seenByRival.offers, [])
  assert.equal(seenByRival.contact, null)
  assert.equal((await customer.browser.get(`/jobs/${data.id}`)).data.contact, null)
})

async function postJob(customer: Person, extra: object = {}): Promise<number> {
  const { data } = await customer.browser.post('/jobs', {
    title: 'Leaking pipe',
    description: 'The pipe in the kitchen is leaking.',
    category: 'Plumbing',
    city: 'Sarajevo',
    address,
    ...extra,
  })
  return data.id
}

test('customers see handymen and handymen see jobs, never the other way', async () => {
  const customer = await register('customer')
  const neighbour = await register('customer')
  const handyman = await register('handyman')
  const rival = await register('handyman')
  const visitor = new Browser()
  const jobId = await postJob(customer)

  assert.equal((await handyman.browser.get('/jobs')).status, 200)
  assert.equal((await customer.browser.get('/jobs')).status, 403)
  assert.equal((await visitor.get('/jobs')).status, 401)
  assert.equal((await handyman.browser.get(`/jobs/${jobId}`)).status, 200)
  assert.equal((await neighbour.browser.get(`/jobs/${jobId}`)).status, 403)
  assert.equal((await visitor.get(`/jobs/${jobId}`)).status, 401)

  assert.equal((await customer.browser.get('/handymen')).status, 200)
  assert.equal((await handyman.browser.get('/handymen')).status, 403)
  assert.equal((await handyman.browser.get(`/handymen/${handyman.id}`)).status, 200)
  assert.equal((await handyman.browser.get(`/handymen/${rival.id}`)).status, 403)
})

test('accepted jobs fill the calendar and cannot overlap', async () => {
  const [first, second] = [await register('customer'), await register('customer')]
  const handyman = await register('handyman')
  const [firstJob, secondJob] = [await postJob(first), await postJob(second)]
  const offerId = async (person: Person, jobId: number) =>
    (await person.browser.get(`/jobs/${jobId}`)).data.offers[0].id as number

  // Both customers get an offer for overlapping days, which is allowed.
  await handyman.browser.post(`/jobs/${firstJob}/offers`, offerFor(100, 0, 3))
  await handyman.browser.post(`/jobs/${secondJob}/offers`, offerFor(80, 2, 2))
  assert.equal((await profile(handyman.id)).nextFreeDay, today())

  // The first one to accept gets the days.
  const oldOffer = await offerId(second, secondJob)
  assert.equal((await first.browser.post(`/jobs/${firstJob}/accept`, { offerId: await offerId(first, firstJob) })).status, 204)
  assert.equal((await second.browser.post(`/jobs/${secondJob}/accept`, { offerId: oldOffer })).status, 409)
  assert.equal((await profile(handyman.id)).nextFreeDay, addDays(today(), 3))

  // The handyman has to suggest new days, and the old offer is gone.
  assert.equal((await handyman.browser.post(`/jobs/${secondJob}/offers`, offerFor(80, 2, 2))).status, 409)
  assert.equal((await handyman.browser.post(`/jobs/${secondJob}/offers`, offerFor(80, 3, 2))).status, 201)
  assert.equal((await second.browser.post(`/jobs/${secondJob}/accept`, { offerId: oldOffer })).status, 404)
  assert.equal((await second.browser.post(`/jobs/${secondJob}/accept`, { offerId: await offerId(second, secondJob) })).status, 204)

  // Finishing early frees the days again.
  await handyman.browser.post(`/jobs/${firstJob}/finish`)
  assert.equal((await profile(handyman.id)).nextFreeDay, today())
})

test('days off are shown as busy without a reason', async () => {
  const handyman = await register('handyman')
  const setDayOff = (day: string, isOff: boolean) => handyman.browser.post('/dashboard/calendar/days-off', { day, isOff })

  assert.equal((await setDayOff(today(), true)).status, 204)
  assert.deepEqual((await profile(handyman.id)).busyDays, [today()])
  assert.equal((await setDayOff(today(), false)).status, 204)
  assert.deepEqual((await profile(handyman.id)).busyDays, [])
  assert.equal((await setDayOff('2020-01-01', true)).status, 400)
  assert.equal((await setDayOff('2027-02-31', true)).status, 400)
})

test('earnings list what was really paid and are private', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman, 100)
  assert.deepEqual((await handyman.browser.get('/dashboard/earnings')).data, [])

  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 90 })
  const { data } = await handyman.browser.get('/dashboard/earnings')
  assert.deepEqual(data, [{ jobId, title: 'Leaking pipe', amount: 90, day: today() }])
  assert.equal((await customer.browser.get('/dashboard/earnings')).status, 403)
})

test('saved handymen tell the customer when an earlier day opens', async () => {
  const customer = await register('customer')
  const other = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(other, handyman)
  const saved = async () => (await customer.browser.get('/saved')).data

  assert.equal((await customer.browser.post(`/saved/${handyman.id}`, { isSaved: true, isWaiting: true })).status, 204)
  assert.equal((await saved())[0].earlierThan, null)
  assert.equal((await handyman.browser.get('/dashboard/calendar')).data.waitingCustomers, 1)

  // The other job ends early, so today is free after all.
  await handyman.browser.post(`/jobs/${jobId}/finish`)
  assert.equal((await saved())[0].nextFreeDay, today())
  assert.equal((await saved())[0].earlierThan, addDays(today(), 1))

  await customer.browser.post(`/saved/${handyman.id}`, { isSaved: false, isWaiting: false })
  assert.deepEqual(await saved(), [])
  assert.equal((await handyman.browser.get('/saved')).status, 403)
})

test('handymen add older work, which is marked and does not change the score', async () => {
  const handyman = await register('handyman')
  const rival = await register('handyman')
  const { data: sample } = await handyman.browser.post('/work', { category: 'Plumbing', title: 'New bathroom' })
  assert.deepEqual((await profile(handyman.id)).work, [], 'nothing to show without a photo')

  assert.equal((await uploadJpeg(rival, `/work/${sample.id}/photos/after`)).status, 404)
  assert.equal((await uploadJpeg(handyman, `/work/${sample.id}/photos/after`)).status, 201)
  const { work, reputation } = await profile(handyman.id)
  assert.equal(work[0].sampleId, sample.id)
  assert.equal(reputation.score, null)
  assert.equal((await fetch(`${baseUrl}/photos/${work[0].photos[0].id}`)).status, 200, 'public on the profile')

  assert.equal((await rival.browser.post(`/work/${sample.id}/delete`)).status, 404)
  assert.equal((await handyman.browser.post(`/work/${sample.id}/delete`)).status, 204)
  assert.deepEqual((await profile(handyman.id)).work, [])
})

test('the address is shown only to the chosen handyman, only during the work', async () => {
  const customer = await register('customer')
  const chosen = await register('handyman')
  const rival = await register('handyman')
  const jobId = await postJob(customer)
  const seenBy = async (person: Person) => (await person.browser.get(`/jobs/${jobId}`)).data.address

  await chosen.browser.post(`/jobs/${jobId}/offers`, offerFor(60))
  await rival.browser.post(`/jobs/${jobId}/offers`, offerFor(50))
  assert.deepEqual(await seenBy(customer), address)
  assert.equal(await seenBy(chosen), null, 'not before the customer accepts')

  const { offers } = (await customer.browser.get(`/jobs/${jobId}`)).data
  await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: offers[0].id })
  assert.deepEqual(await seenBy(chosen), address)
  assert.equal(await seenBy(rival), null)

  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 60 })
  assert.equal(await seenBy(chosen), null, 'not after the work is done')
  assert.deepEqual(await seenBy(customer), address)
})

test('urgent jobs come first, start by tomorrow and include the extra in the price', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const urgentJob = await postJob(customer, { urgentBonus: 40 })
  await postJob(customer)
  const { data: jobs } = await handyman.browser.get('/jobs')
  assert.equal(jobs[0].id, urgentJob)

  assert.equal((await handyman.browser.post(`/jobs/${urgentJob}/offers`, offerFor(100, 2))).status, 409)
  assert.equal((await handyman.browser.post(`/jobs/${urgentJob}/offers`, offerFor(100, 1))).status, 201)
  const { offers } = (await customer.browser.get(`/jobs/${urgentJob}`)).data
  assert.equal(offers[0].price, 140)
  await customer.browser.post(`/jobs/${urgentJob}/accept`, { offerId: offers[0].id })
  assert.equal((await handyman.browser.get(`/jobs/${urgentJob}`)).data.agreedPrice, 140)
})

test('a payment counts only when both sides agree on it', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const honesty = async () => (await profile(handyman.id)).reputation.priceHonesty

  // The customer lies about paying more. It must not hurt the handyman.
  const lie = await startJob(customer, handyman, 100)
  await customer.browser.post(`/jobs/${lie}/complete`, { finalPrice: 300 })
  assert.equal(await honesty(), null, 'nothing counts before the handyman answers')
  await handyman.browser.post(`/jobs/${lie}/payment`, { receivedPrice: 100 })
  assert.equal(await paymentState(customer, lie), 'disputed')
  assert.equal(await honesty(), null)

  // The customer admits it, so the dispute is over.
  assert.equal((await customer.browser.post(`/jobs/${lie}/payment/settle`)).status, 204)
  assert.equal(await paymentState(handyman, lie), 'confirmed')
  assert.equal(await honesty(), 100)
  assert.equal((await customer.browser.post(`/jobs/${lie}/payment/settle`)).status, 409)
})

test('paying less is fine only if the handyman agreed to it', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const discount = await startJob(customer, handyman, 100)
  await payJob(customer, handyman, discount, 70, 70, { isLowerPriceAgreed: true })
  assert.equal(await paymentState(customer, discount), 'confirmed')

  const underpaid = await startJob(customer, handyman, 100)
  await payJob(customer, handyman, underpaid, 70, 70)
  assert.equal(await paymentState(customer, underpaid), 'disputed')
  await customer.browser.post(`/jobs/${underpaid}/payment/settle`)
  assert.equal(await paymentState(customer, underpaid), 'disputed', 'the customer cannot forgive their own debt')
  await handyman.browser.post(`/jobs/${underpaid}/payment/settle`)
  assert.equal(await paymentState(customer, underpaid), 'confirmed')
})

test('a handyman cannot hide an overcharge by staying silent', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman, 40)
  await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: 120 })
  db.prepare('UPDATE jobs SET closed_at = ? WHERE id = ?').run(timestamp(-15), jobId)
  assert.equal(await paymentState(customer, jobId), 'unanswered')
  assert.equal((await profile(handyman.id)).reputation.priceHonesty, 0)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/payment`, { receivedPrice: 40 })).status, 409)
})

test('handymen are warned about a customer with disputes with many people', async () => {
  const customer = await register('customer')
  const reader = await register('handyman')
  const openJob = await postJob(customer)
  const seen = async () => (await reader.browser.get(`/jobs/${openJob}`)).data

  for (const people of [1, 2, 3]) {
    const handyman = await register('handyman')
    await payJob(customer, handyman, await startJob(customer, handyman, 100), 100, 20)
    const job = await seen()
    assert.equal(job.customer.reputation.payments.disputedPeople, people)
    assert.equal(job.hasCustomerWarning, people === 3)
  }
})

test('a cancelled booking opens again and shows on the profile', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const other = await register('handyman')
  const jobId = await postJob(customer)
  for (const person of [handyman, other]) await person.browser.post(`/jobs/${jobId}/offers`, offerFor(100))
  const seen = async () => (await customer.browser.get(`/jobs/${jobId}`)).data
  await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: (await seen()).offers[0].id })

  const path = `/jobs/${jobId}/cancel-booking`
  assert.equal((await other.browser.post(path, { reason: 'I want this job myself.' })).status, 403)
  assert.equal((await handyman.browser.post(path, { reason: 'My van broke down today.' })).status, 204)
  const job = await seen()
  assert.equal(job.status, 'open')
  assert.equal(job.offers.length, 1, 'the other offer is still there')
  assert.ok(job.cancelledBy)
  assert.deepEqual((await profile(handyman.id)).reputation.reliability, {
    noShows: 0,
    contestedNoShows: 0,
    cancelled: 1,
    cancelledLate: 1,
  })
  assert.equal((await handyman.browser.get(`/jobs/${jobId}`)).data.address, null)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/offers`, offerFor(200))).status, 409)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })).status, 204)
})

test('a no-show counts from the agreed day and cannot be hidden by cancelling', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await postJob(customer)
  await handyman.browser.post(`/jobs/${jobId}/offers`, offerFor(100, 3))
  const { data: job } = await customer.browser.get(`/jobs/${jobId}`)
  await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })

  const report = () => customer.browser.post(`/jobs/${jobId}/report`, { reason: 'no_show' })
  assert.equal((await report()).status, 409, 'the agreed day has not come yet')
  db.prepare('UPDATE offers SET start_date = ? WHERE id = ?').run(addDays(today(), -1), job.offers[0].id)
  const cancel = await handyman.browser.post(`/jobs/${jobId}/cancel-booking`, { reason: 'I was too busy to come.' })
  assert.equal(cancel.status, 409)
  assert.equal((await report()).status, 204)
  assert.equal((await profile(handyman.id)).reputation.reliability.noShows, 1)

  const again = await customer.browser.post(`/jobs/${jobId}/repost`)
  assert.equal(again.status, 201)
  assert.equal((await customer.browser.get(`/jobs/${again.data.id}`)).data.status, 'open')
})

test('a new day counts only when both sides agree', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await startJob(customer, handyman)
  const other = await postJob(customer)
  await handyman.browser.post(`/jobs/${other}/offers`, offerFor(100, 5))
  const { data: booked } = await customer.browser.get(`/jobs/${other}`)
  await customer.browser.post(`/jobs/${other}/accept`, { offerId: booked.offers[0].id })

  const suggest = (person: Person, days: number) => person.browser.post(`/jobs/${jobId}/day`, { day: addDays(today(), days) })
  const answer = (person: Person, isAccepted: boolean) => person.browser.post(`/jobs/${jobId}/day/answer`, { isAccepted })
  const startDate = async () => (await customer.browser.get(`/jobs/${jobId}`)).data.offers[0].startDate

  assert.equal((await suggest(customer, 5)).status, 409, 'the handyman is booked')
  assert.equal((await suggest(customer, 3)).status, 201)
  assert.equal(await startDate(), today(), 'a suggestion alone changes nothing')
  assert.equal((await answer(customer, true)).status, 403, 'nobody can accept their own day')
  assert.equal((await suggest(handyman, 2)).status, 409, 'answer first')
  assert.equal((await answer(handyman, true)).status, 204)
  assert.equal(await startDate(), addDays(today(), 3))
  assert.deepEqual((await profile(handyman.id)).busyDays, [addDays(today(), 3), addDays(today(), 5)])
  assert.equal((await customer.browser.post(`/jobs/${jobId}/report`, { reason: 'no_show' })).status, 409, 'the day moved')

  await suggest(handyman, 4)
  await answer(customer, false)
  assert.equal(await startDate(), addDays(today(), 3))
})

test('both sides can report a no-show and object to it', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const openJob = await postJob(customer)
  const seen = async () => (await handyman.browser.get(`/jobs/${openJob}`)).data.customer.reputation.reliability

  const jobId = await startJob(customer, handyman)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/report`, { reason: 'nobody_home' })).status, 400)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/nobody-home`)).status, 403)
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/nobody-home`)).status, 204)
  assert.equal((await seen()).noShows, 1)
  const { reliability, problemJobs } = (await profile(handyman.id)).reputation
  assert.deepEqual([reliability.noShows, problemJobs], [0, 0], 'not the fault of the handyman')

  assert.equal((await handyman.browser.post(`/jobs/${jobId}/contest`)).status, 409)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/contest`)).status, 204)
  assert.equal((await customer.browser.post(`/jobs/${jobId}/contest`)).status, 409, 'only once')
  assert.deepEqual([(await seen()).noShows, (await seen()).contestedNoShows], [0, 1])
})

test('either side can buy materials and the price follows', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await postJob(customer)
  const materials = [{ name: 'Pipe', price: 30 }, { name: 'Seal', price: 10 }]
  await handyman.browser.post(`/jobs/${jobId}/offers`, { ...offerFor(100), materials })
  const seen = async () => (await customer.browser.get(`/jobs/${jobId}`)).data
  const [offer] = (await seen()).offers
  await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: offer.id })
  assert.equal((await seen()).agreedPrice, 140)

  const [pipe, seal] = offer.materials
  const path = (id: number, action: string) => `/jobs/${jobId}/materials/${id}/${action}`
  assert.equal((await handyman.browser.post(path(pipe.id, 'buyer'), { buyer: 'customer' })).status, 403)
  assert.equal((await customer.browser.post(path(pipe.id, 'buyer'), { buyer: 'customer' })).status, 204)
  assert.equal((await seen()).agreedPrice, 110)
  assert.equal((await customer.browser.post(path(seal.id, 'bought'))).status, 403, 'the handyman buys this')
  assert.equal((await handyman.browser.post(path(seal.id, 'bought'))).status, 204)
  assert.equal((await customer.browser.post(path(seal.id, 'buyer'), { buyer: 'customer' })).status, 409, 'already bought')

  await payJob(customer, handyman, jobId, 110, 110)
  const { data: earnings } = await handyman.browser.get('/dashboard/earnings')
  assert.equal(earnings[0].amount, 100, 'materials are not earnings')
  assert.equal((await profile(handyman.id)).reputation.priceHonesty, 100)
})

test('a guarantee gives a free repair, and ignoring it shows on the profile', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const jobId = await postJob(customer)
  await handyman.browser.post(`/jobs/${jobId}/offers`, { ...offerFor(100), guaranteeMonths: 6 })
  const { data: job } = await customer.browser.get(`/jobs/${jobId}`)
  await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })
  await payJob(customer, handyman, jobId, 100, 100)

  const claim = () => customer.browser.post(`/jobs/${jobId}/guarantee`, { description: 'The pipe is leaking again.' })
  const address = async () => (await handyman.browser.get(`/jobs/${jobId}`)).data.address
  const record = async () => (await profile(handyman.id)).reputation.guarantee
  assert.equal(await address(), null)
  assert.equal((await claim()).status, 201)
  assert.equal((await claim()).status, 409, 'one at a time')
  assert.ok(await address(), 'needed again for the repair')
  assert.equal((await handyman.browser.post(`/jobs/${jobId}/guarantee/fixed`)).status, 204)
  assert.equal(await address(), null)

  await claim()
  db.prepare(`UPDATE guarantee_claims SET created_at = ? WHERE job_id = ? AND status = 'open'`).run(timestamp(-15), jobId)
  assert.deepEqual(await record(), { jobs: 1, fixed: 1, declined: 0, ignored: 1 })
  db.prepare('UPDATE jobs SET closed_at = ? WHERE id = ?').run(timestamp(-400), jobId)
  await customer.browser.post(`/jobs/${jobId}/guarantee/fixed`)
  assert.equal((await claim()).status, 409, 'the guarantee is over')
})

test('the price guide uses only the price of the work', async () => {
  const customer = await register('customer')
  const handyman = await register('handyman')
  const guide = async () => (await customer.browser.get('/prices?category=Moving')).data
  for (const price of [100, 200, 300]) {
    assert.equal(await guide(), null, 'too few jobs')
    const jobId = await postJob(customer, { category: 'Moving', urgentBonus: 50 })
    await handyman.browser.post(`/jobs/${jobId}/offers`, { ...offerFor(price), materials: [{ name: 'Boxes', price: 40 }] })
    const { data: job } = await customer.browser.get(`/jobs/${jobId}`)
    await customer.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })
    await customer.browser.post(`/jobs/${jobId}/complete`, { finalPrice: price + 90 })
  }
  const { average, sampleSize } = await guide()
  assert.deepEqual({ average, sampleSize }, { average: 200, sampleSize: 3 })

  const byTask = async () => (await customer.browser.get('/prices?category=Moving&task=A%20few%20items')).data
  assert.equal((await byTask()).task, null, 'too few of this task, so the whole service is used')
  db.prepare(`UPDATE jobs SET task = 'A few items' WHERE category = 'Moving'`).run()
  assert.equal((await byTask()).task, 'A few items')
  assert.equal((await customer.browser.get('/prices?category=Moving&task=Lights')).status, 400)
})

test('reminders come back every year and are private', async () => {
  const customer = await register('customer')
  const stranger = await register('customer')
  const reminder = { title: 'Clean the AC', category: 'Heating', dueDay: addDays(today(), 10), months: 12 }
  assert.equal((await customer.browser.post('/reminders', { ...reminder, months: 1 })).status, 400)
  assert.equal((await customer.browser.post('/reminders', reminder)).status, 201)
  const [saved] = (await customer.browser.get('/reminders')).data
  assert.equal(saved.isDue, true)
  assert.equal((await stranger.browser.post(`/reminders/${saved.id}/remove`)).status, 404)
  assert.equal((await stranger.browser.get(`/reminders/${saved.id}/calendar`)).status, 404)
  const file = await fetch(`${baseUrl}/reminders/${saved.id}/calendar`, {
    headers: { Cookie: `session=${customer.browser.cookies.get('session')}` },
  })
  assert.match(file.headers.get('content-type')!, /text\/calendar/)
  assert.match(await file.text(), /RRULE:FREQ=MONTHLY;INTERVAL=12\r\nSUMMARY:Clean the AC/)
  await customer.browser.post(`/reminders/${saved.id}/done`)
  const [next] = (await customer.browser.get('/reminders')).data
  assert.equal(next.isDue, false)
  assert.equal(next.dueDay.slice(4), saved.dueDay.slice(4))
})

test('neighbours share a problem and split the price', async () => {
  const [ana, ben, stranger] = [await register('customer'), await register('customer'), await register('customer')]
  const handyman = await register('handyman')
  const view = async (person: Person) => (await person.browser.get('/building')).data.building
  await ana.browser.post('/building', { name: 'Test Street 1', city: 'Sarajevo' })
  const { code } = await view(ana)
  assert.equal((await ben.browser.post('/building/join', { code: 'WRONG222' })).status, 404)
  assert.equal((await ben.browser.post('/building/join', { code })).status, 204)

  const text = { title: 'Broken intercom', category: 'Electrical', description: 'Nobody can hear the bell any more.' }
  const { data: issue } = await ana.browser.post('/building/issues', text)
  assert.equal((await stranger.browser.post(`/building/issues/${issue.id}/support`, { isSupporting: true })).status, 403)
  await ben.browser.post(`/building/issues/${issue.id}/support`, { isSupporting: true })

  const jobId = await postJob(ben, { issueId: issue.id })
  const second = { ...text, city: 'Sarajevo', address, issueId: issue.id }
  assert.equal((await ana.browser.post('/jobs', second)).status, 409, 'only one job per problem')
  await handyman.browser.post(`/jobs/${jobId}/offers`, offerFor(101))
  const { data: job } = await ben.browser.get(`/jobs/${jobId}`)
  await ben.browser.post(`/jobs/${jobId}/accept`, { offerId: job.offers[0].id })

  const [seen] = (await view(ana)).issues
  assert.deepEqual([seen.status, seen.price, seen.pricePerPerson, seen.jobId], ['agreed', 101, 51, null])
  assert.equal((await ana.browser.post(`/building/issues/${issue.id}/support`, { isSupporting: false })).status, 409)
})

test('one phone number cannot open two accounts', async () => {
  const account = { role: 'customer', name: 'Copy Cat', password: 'test-password', city: 'Tuzla', address }
  const first = await new Browser().post('/auth/register', { ...account, email: 'a@test.ba', phone: '062 555 111' })
  const second = await new Browser().post('/auth/register', { ...account, email: 'b@test.ba', phone: '+38762555111' })
  assert.equal(first.status, 201)
  assert.equal(second.status, 409)
})

test('bad input is rejected with a clear message', async () => {
  const { status, data } = await new Browser().post('/auth/register', { role: 'admin' })
  assert.equal(status, 400)
  assert.match(data.error, /account type/)
})

// Keep this test last: it damages the reviews on purpose.
test('changing a review in the database is refused, and detected if forced', async () => {
  const visitor = new Browser()
  assert.equal((await visitor.get('/reviews/integrity')).data.valid, true)

  assert.throws(() => db.exec('UPDATE reviews SET rating = 5'), /cannot be edited/)
  assert.throws(() => db.exec('DELETE FROM reviews'), /cannot be deleted/)

  db.exec('DROP TRIGGER reviews_no_update')
  db.exec('UPDATE reviews SET rating = 5 WHERE id = 1')
  const { data } = await visitor.get('/reviews/integrity')
  assert.equal(data.valid, false)
  assert.equal(data.brokenAtReviewId, 1)
})
