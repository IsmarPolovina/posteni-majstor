import type { Address } from '../../shared/types.ts'
import { db } from '../db.ts'
import { asBody, readOptionalText, readText } from '../validate.ts'

export function readAddress(value: unknown): Address {
  const body = asBody(value)
  return {
    street: readText(body, 'street', 'Street and number', 3, 120),
    floor: readOptionalText(body, 'floor', 'Floor', 20),
    apartment: readOptionalText(body, 'apartment', 'Apartment', 20),
    note: readOptionalText(body, 'note', 'How to find you', 200),
  }
}

/** Every job keeps its own copy, because the work can be at another address. */
export function saveAddress({ street, floor, apartment, note }: Address) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO addresses (street, floor, apartment, note) VALUES (?, ?, ?, ?)')
    .run(street, floor, apartment, note)
  return Number(lastInsertRowid)
}

export function findAddress(id: number) {
  return db.prepare('SELECT street, floor, apartment, note FROM addresses WHERE id = ?').get(id) as Address
}
