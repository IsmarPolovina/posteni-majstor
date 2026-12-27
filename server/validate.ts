import { addDays, today } from '../shared/dates.ts'
import { HttpError } from './errors.ts'

// Never trust the browser: every value from a request goes through these.

type Body = Record<string, unknown>

export function asBody(value: unknown): Body {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new HttpError(400, 'A JSON object is required')
  }
  return value as Body
}

export function readText(body: Body, field: string, label: string, min: number, max: number) {
  const value = body[field]
  const text = typeof value === 'string' ? value.trim() : ''
  if (text.length < min || text.length > max) {
    throw new HttpError(400, `${label} must be between ${min} and ${max} characters`)
  }
  return text
}

export function readOptionalText(body: Body, field: string, label: string, max: number) {
  return body[field] === undefined ? '' : readText(body, field, label, 0, max)
}

export function readInteger(body: Body, field: string, label: string, min: number, max: number) {
  const value = body[field]
  if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
    throw new HttpError(400, `${label} must be a whole number from ${min} to ${max}`)
  }
  return value
}

export function readChoice<T extends string>(value: unknown, choices: readonly T[], label: string): T {
  const match = choices.find((choice) => choice === value)
  if (!match) throw new HttpError(400, `Choose a valid ${label}`)
  return match
}

/** Like readChoice, but a missing or empty value is allowed (for filters). */
export function readOptionalChoice<T extends string>(value: unknown, choices: readonly T[], label: string) {
  return value === undefined || value === '' ? null : readChoice(value, choices, label)
}

export function readEmail(body: Body) {
  const email = readText(body, 'email', 'Email', 5, 200).toLowerCase()
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpError(400, 'Enter a valid email')
  return email
}

/** Accepts 061 123 456 or +387 61 123 456 and always stores +38761123456. */
export function readPhone(body: Body) {
  const digits = String(body.phone ?? '').replace(/[\s\-/()]/g, '')
  const national = digits.replace(/^(\+387|00387|0)/, '')
  if (national === digits || !/^[3-6]\d{7,8}$/.test(national)) {
    throw new HttpError(400, 'Enter a Bosnian phone number, for example 061 123 456')
  }
  return `+387${national}`
}

const MAX_DAYS_AHEAD = 365

/** A calendar day from today up to one year ahead, like 2026-12-31. */
export function readDay(body: Body, field: string, label: string) {
  const day = String(body[field] ?? '')
  const isRealDay = /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && addDays(day, 0) === day
  if (!isRealDay || day < today() || day > addDays(today(), MAX_DAYS_AHEAD)) {
    throw new HttpError(400, `${label} must be a date from today up to one year ahead`)
  }
  return day
}

export function readId(value: unknown) {
  const id = Number(value)
  if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(404, 'Not found')
  return id
}
