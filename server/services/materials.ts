// The offer lists every material with its price, so the customer sees the full
// cost before accepting. The customer then decides who buys each thing.
import { MAX_MATERIALS } from '../../shared/constants.ts'
import type { Material, Role } from '../../shared/types.ts'
import { db } from '../db.ts'
import { HttpError } from '../errors.ts'
import { asBody, readInteger, readText } from '../validate.ts'

type NewMaterial = { name: string; price: number }

/** SQL for what the handyman buys for the customer (needs offers as o). */
export const MATERIALS_PRICE = `COALESCE(
  (SELECT SUM(m.price) FROM materials m WHERE m.offer_id = o.id AND m.buyer = 'handyman'), 0)`

export function readMaterials(value: unknown): NewMaterial[] {
  if (value === undefined) return []
  if (!Array.isArray(value) || value.length > MAX_MATERIALS) {
    throw new HttpError(400, `You can list up to ${MAX_MATERIALS} materials`)
  }
  return value.map((item) => {
    const body = asBody(item)
    return {
      name: readText(body, 'name', 'Material', 2, 80),
      price: readInteger(body, 'price', 'Material price', 0, 100_000),
    }
  })
}

export function saveMaterials(offerId: number, materials: NewMaterial[]) {
  const insert = db.prepare('INSERT INTO materials (offer_id, name, price) VALUES (?, ?, ?)')
  for (const { name, price } of materials) insert.run(offerId, name, price)
}

export function listMaterials(offerId: number): Material[] {
  return db
    .prepare('SELECT id, name, price, buyer, is_bought AS isBought FROM materials WHERE offer_id = ? ORDER BY id')
    .all(offerId)
    .map((row) => ({ ...row, isBought: row.isBought === 1 }) as Material)
}

function findUnbought(offerId: number, materialId: number) {
  const material = listMaterials(offerId).find(({ id }) => id === materialId)
  if (!material) throw new HttpError(404, 'This material is not on the list')
  if (material.isBought) throw new HttpError(409, 'This was already bought')
  return material
}

export function setBuyer(offerId: number, materialId: number, buyer: Role) {
  const { id } = findUnbought(offerId, materialId)
  db.prepare('UPDATE materials SET buyer = ? WHERE id = ?').run(buyer, id)
}

export function markBought(offerId: number, materialId: number, role: Role) {
  const { id, buyer } = findUnbought(offerId, materialId)
  if (buyer !== role) throw new HttpError(403, 'The other side buys this')
  db.prepare('UPDATE materials SET is_bought = 1 WHERE id = ?').run(id)
}
