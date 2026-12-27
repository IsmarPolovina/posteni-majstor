import { Router } from 'express'
import { CATEGORIES, CITY_NAMES } from '../../shared/constants.ts'
import { requireUser } from '../auth.ts'
import { transaction } from '../db.ts'
import { HttpError } from '../errors.ts'
import { rateLimit } from '../rateLimit.ts'
import { addIssue, createBuilding, getBuilding, joinBuilding, leaveBuilding, setSupport, solveIssue } from '../services/buildings.ts'
import { asBody, readChoice, readId, readText } from '../validate.ts'

export const buildingRoutes = Router()

// Slows down anybody who tries to guess invite codes.
const limitJoining = rateLimit(20, 10 * 60 * 1000)

buildingRoutes.get('/', (req, res) => {
  res.json({ building: getBuilding(requireUser(req, 'customer').id) })
})

buildingRoutes.post('/', (req, res) => {
  const { id } = requireUser(req, 'customer')
  const body = asBody(req.body)
  const name = readText(body, 'name', 'Building name', 3, 80)
  const city = readChoice(body.city, CITY_NAMES, 'city')
  transaction(() => createBuilding(id, name, city))
  res.status(201).end()
})

buildingRoutes.post('/join', limitJoining, (req, res) => {
  joinBuilding(requireUser(req, 'customer').id, readText(asBody(req.body), 'code', 'Code', 8, 8))
  res.status(204).end()
})

buildingRoutes.post('/leave', (req, res) => {
  leaveBuilding(requireUser(req, 'customer').id)
  res.status(204).end()
})

buildingRoutes.post('/issues', (req, res) => {
  const { id } = requireUser(req, 'customer')
  const body = asBody(req.body)
  const issue = {
    title: readText(body, 'title', 'Title', 5, 100),
    category: readChoice(body.category, CATEGORIES, 'service'),
    description: readText(body, 'description', 'Description', 20, 1000),
  }
  res.status(201).json({ id: transaction(() => addIssue(id, issue)) })
})

buildingRoutes.post('/issues/:id/support', (req, res) => {
  const { id } = requireUser(req, 'customer')
  const { isSupporting } = asBody(req.body)
  if (typeof isSupporting !== 'boolean') throw new HttpError(400, 'Say whether you have this problem too')
  setSupport(id, readId(req.params.id), isSupporting)
  res.status(204).end()
})

buildingRoutes.post('/issues/:id/solve', (req, res) => {
  solveIssue(requireUser(req, 'customer').id, readId(req.params.id))
  res.status(204).end()
})
