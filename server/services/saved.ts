// Handymen a customer saved for later, and the waiting list for an earlier day.
import { today } from '../../shared/dates.ts'
import { db, timestamp } from '../db.ts'

/** knownFreeDay is set while the customer waits: it is the day they were told. */
type Saved = { handymanId: number; knownFreeDay: string | null }

const SELECT_SAVED = 'SELECT handyman_id AS handymanId, known_free_day AS knownFreeDay FROM saved_handymen'

export function listSaved(customerId: number) {
  return db.prepare(`${SELECT_SAVED} WHERE customer_id = ? ORDER BY created_at DESC`).all(customerId) as Saved[]
}

export function findSaved(customerId: number, handymanId: number) {
  return db.prepare(`${SELECT_SAVED} WHERE customer_id = ? AND handyman_id = ?`).get(customerId, handymanId) as
    | Saved
    | undefined
}

export function saveHandyman(customerId: number, handymanId: number, knownFreeDay: string | null) {
  db.prepare(
    `INSERT INTO saved_handymen (customer_id, handyman_id, known_free_day, created_at) VALUES (?, ?, ?, ?)
     ON CONFLICT (customer_id, handyman_id) DO UPDATE SET known_free_day = excluded.known_free_day`,
  ).run(customerId, handymanId, knownFreeDay, timestamp())
}

export function removeSaved(customerId: number, handymanId: number) {
  db.prepare('DELETE FROM saved_handymen WHERE customer_id = ? AND handyman_id = ?').run(customerId, handymanId)
}

/** The handyman sees how many people wait, but not who they are. */
export function countWaiting(handymanId: number) {
  const row = db
    .prepare('SELECT COUNT(*) AS count FROM saved_handymen WHERE handyman_id = ? AND known_free_day > ?')
    .get(handymanId, today())
  return Number(row?.count)
}
