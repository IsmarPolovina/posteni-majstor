import { Router } from 'express'
import { CATEGORIES, CITY_NAMES } from '../../shared/constants.ts'
import { checkPassword, endSession, findUser, getUser, hashPassword, startSession } from '../auth.ts'
import { db, timestamp, transaction } from '../db.ts'
import { HttpError } from '../errors.ts'
import { rateLimit } from '../rateLimit.ts'
import { readAddress, saveAddress } from '../services/addresses.ts'
import { asBody, readChoice, readEmail, readPhone, readText } from '../validate.ts'

export const authRoutes = Router()

const limitAttempts = rateLimit(100, 10 * 60 * 1000)

authRoutes.get('/me', (req, res) => {
  res.json(getUser(req))
})

authRoutes.post('/register', limitAttempts, (req, res) => {
  const body = asBody(req.body)
  const role = readChoice(body.role, ['customer', 'handyman'], 'account type')
  const name = readText(body, 'name', 'Name', 2, 60)
  const email = readEmail(body)
  const phone = readPhone(body)
  const password = readText(body, 'password', 'Password', 8, 100)
  const city = readChoice(body.city, CITY_NAMES, 'city')
  const address = role === 'customer' ? readAddress(body.address) : null
  const bio = role === 'handyman' ? readText(body, 'bio', 'About you', 10, 500) : ''
  const chosen = role === 'handyman' && Array.isArray(body.categories) ? body.categories : []
  const categories = new Set(chosen.map((category) => readChoice(category, CATEGORIES, 'service')))
  if (role === 'handyman' && categories.size === 0) throw new HttpError(400, 'Choose at least one service')

  // One phone number and one email per account makes fake accounts harder.
  const taken = db.prepare('SELECT 1 FROM users WHERE email = ? OR phone = ?').get(email, phone)
  if (taken) throw new HttpError(409, 'An account with this email or phone already exists')

  const userId = transaction(() => {
    const { lastInsertRowid } = db
      .prepare(
        `INSERT INTO users (role, name, email, phone, password_hash, city, address_id, bio, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(role, name, email, phone, hashPassword(password), city, address && saveAddress(address), bio, timestamp())
    const addCategory = db.prepare('INSERT INTO handyman_categories (user_id, category) VALUES (?, ?)')
    for (const category of categories) addCategory.run(lastInsertRowid, category)
    return Number(lastInsertRowid)
  })

  startSession(req, res, userId)
  res.status(201).json(findUser(userId))
})

authRoutes.post('/login', limitAttempts, (req, res) => {
  const body = asBody(req.body)
  const email = readEmail(body)
  const password = readText(body, 'password', 'Password', 1, 100)

  const user = db.prepare('SELECT id, password_hash AS passwordHash FROM users WHERE email = ?').get(email)
  // Same message for both cases, so nobody can find out which emails exist.
  if (!user || !checkPassword(password, String(user.passwordHash))) {
    throw new HttpError(401, 'Wrong email or password')
  }

  startSession(req, res, Number(user.id))
  res.json(findUser(Number(user.id)))
})

authRoutes.post('/logout', (req, res) => {
  endSession(req, res)
  res.status(204).end()
})
