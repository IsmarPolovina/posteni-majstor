import type { Category, City } from '../../shared/constants.ts'
import type { CurrentUser, HandymanSummary } from '../../shared/types.ts'
import { db } from '../db.ts'
import { findNextFreeDay, listBusyDays } from './calendar.ts'
import { distanceKm } from './distance.ts'
import { getReputation } from './reputation.ts'
import { findSaved } from './saved.ts'

type HandymanRow = { id: number; name: string; city: City; bio: string; memberSince: string; categories: string }

const SELECT_HANDYMAN = `
  SELECT u.id, u.name, u.city, u.bio, u.created_at AS memberSince,
         (SELECT GROUP_CONCAT(category, '|') FROM handyman_categories WHERE user_id = u.id) AS categories
  FROM users u WHERE u.role = 'handyman'`

function toSummary(row: HandymanRow, user: CurrentUser | null, near: City | null): HandymanSummary {
  const saved = user && findSaved(user.id, row.id)
  return {
    ...row,
    categories: row.categories.split('|') as Category[],
    distanceKm: near ? distanceKm(near, row.city) : null,
    nextFreeDay: findNextFreeDay(listBusyDays(row.id)),
    reputation: getReputation(row.id),
    isSaved: Boolean(saved),
    isWaiting: Boolean(saved?.knownFreeDay),
  }
}

export function listHandymen(category: Category | null, user: CurrentUser | null, near: City | null) {
  const rows = db
    .prepare(
      `${SELECT_HANDYMAN}
       AND (? IS NULL OR u.id IN (SELECT user_id FROM handyman_categories WHERE category = ?))`,
    )
    .all(category, category) as HandymanRow[]
  return rows.map((row) => toSummary(row, user, near))
}

export function findHandyman(id: number, user: CurrentUser | null) {
  const row = db.prepare(`${SELECT_HANDYMAN} AND u.id = ?`).get(id) as HandymanRow | undefined
  return row ? toSummary(row, user, user?.city ?? null) : null
}
