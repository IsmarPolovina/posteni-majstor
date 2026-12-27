import { createHash, randomBytes, scryptSync, timingSafeEqual } from 'node:crypto'
import type { Request, Response } from 'express'
import type { CurrentUser, Role } from '../shared/types.ts'
import { db, timestamp } from './db.ts'
import { HttpError } from './errors.ts'
import { findAddress } from './services/addresses.ts'

const SESSION_DAYS = 7
const DEVICE_DAYS = 365
const DAY_MS = 24 * 60 * 60 * 1000

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex')
  return `${salt}:${scryptSync(password, salt, 64).toString('hex')}`
}

export function checkPassword(password: string, stored: string) {
  const [salt, key] = stored.split(':')
  return timingSafeEqual(scryptSync(password, salt, 64), Buffer.from(key, 'hex'))
}

function sha256(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

function readCookie(req: Request, name: string) {
  const pairs = (req.headers.cookie ?? '').split(';').map((pair) => pair.trim().split('='))
  return pairs.find(([key]) => key === name)?.[1] ?? null
}

function setCookie(res: Response, name: string, value: string, days: number) {
  res.cookie(name, value, {
    httpOnly: true, // JavaScript in the page cannot read it
    sameSite: 'lax', // other websites cannot send it with their requests
    secure: process.env.NODE_ENV === 'production',
    maxAge: days * DAY_MS,
  })
}

export function startSession(req: Request, res: Response, userId: number) {
  const token = randomBytes(32).toString('hex')
  // Only the hash is stored, so a leaked database does not leak logins.
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(
    sha256(token),
    userId,
    timestamp(SESSION_DAYS),
  )
  setCookie(res, 'session', token, SESSION_DAYS)
  rememberDevice(req, res, userId)
}

/** Links this browser to the account. See services/trust.ts for how it is used. */
function rememberDevice(req: Request, res: Response, userId: number) {
  const deviceId = readCookie(req, 'device') ?? randomBytes(16).toString('hex')
  db.prepare('INSERT OR IGNORE INTO devices (user_id, device_id) VALUES (?, ?)').run(userId, sha256(deviceId))
  setCookie(res, 'device', deviceId, DEVICE_DAYS)
}

export function endSession(req: Request, res: Response) {
  const token = readCookie(req, 'session')
  if (token) db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(sha256(token))
  res.clearCookie('session')
}

/** The logged-in user's own data. Never send this to anybody else. */
export function findUser(id: number): CurrentUser {
  const row = db
    .prepare('SELECT id, role, name, email, phone, city, address_id AS addressId FROM users WHERE id = ?')
    .get(id) as Omit<CurrentUser, 'address'> & { addressId: number | null }
  const { addressId, ...user } = row
  return { ...user, address: addressId === null ? null : findAddress(addressId) }
}

export function getUser(req: Request): CurrentUser | null {
  const token = readCookie(req, 'session')
  if (!token) return null
  const session = db
    .prepare('SELECT user_id AS userId FROM sessions WHERE token_hash = ? AND expires_at > ?')
    .get(sha256(token), timestamp())
  return session ? findUser(Number(session.userId)) : null
}

export function requireUser(req: Request, role?: Role): CurrentUser {
  const user = getUser(req)
  if (!user) throw new HttpError(401, 'Please log in first')
  if (role && user.role !== role) throw new HttpError(403, `Only a ${role} can do this`)
  return user
}
