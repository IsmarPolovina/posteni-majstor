// Neighbours share the problems of their building. A group is private: only
// people with the invite code, for example from the notice board, can join.
import { randomInt } from 'node:crypto'
import type { Category, City } from '../../shared/constants.ts'
import type { Building, BuildingIssue, JobStatus } from '../../shared/types.ts'
import { db, timestamp } from '../db.ts'
import { HttpError } from '../errors.ts'
import { AGREED_PRICE } from './priceChanges.ts'

// Without 0, O, 1 and I, because people copy the code by hand.
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function createCode() {
  return Array.from({ length: 8 }, () => CODE_LETTERS[randomInt(CODE_LETTERS.length)]).join('')
}

function findBuildingId(userId: number) {
  const row = db.prepare('SELECT building_id AS id FROM building_members WHERE user_id = ?').get(userId)
  return row ? Number(row.id) : null
}

function requireBuildingId(userId: number) {
  const id = findBuildingId(userId)
  if (!id) throw new HttpError(403, 'Join a building first')
  return id
}

function addMember(buildingId: number, userId: number) {
  if (findBuildingId(userId)) throw new HttpError(409, 'You are already in a building. Leave it first.')
  db.prepare('INSERT INTO building_members (user_id, building_id) VALUES (?, ?)').run(userId, buildingId)
}

export function createBuilding(userId: number, name: string, city: City) {
  const { lastInsertRowid } = db
    .prepare('INSERT INTO buildings (name, city, code) VALUES (?, ?, ?)')
    .run(name, city, createCode())
  addMember(Number(lastInsertRowid), userId)
}

export function joinBuilding(userId: number, code: string) {
  const row = db.prepare('SELECT id FROM buildings WHERE code = ?').get(code.toUpperCase())
  if (!row) throw new HttpError(404, 'No building has this code')
  addMember(Number(row.id), userId)
}

export function leaveBuilding(userId: number) {
  db.prepare('DELETE FROM building_members WHERE user_id = ?').run(userId)
}

type IssueRow = Omit<BuildingIssue, 'status' | 'isMine' | 'isSupporting' | 'pricePerPerson'> & {
  authorId: number
  solvedAt: string | null
  jobStatus: JobStatus | null
  jobOwnerId: number | null
  isSupporting: number
}

function getStatus(row: IssueRow): BuildingIssue['status'] {
  if (row.solvedAt || row.jobStatus === 'completed') return 'fixed'
  if (row.jobStatus === 'in_progress') return 'agreed'
  return row.jobStatus === 'open' ? 'looking' : 'reported'
}

function listIssues(buildingId: number, userId: number): BuildingIssue[] {
  const rows = db
    .prepare(
      `SELECT i.id, i.title, i.category, i.description, i.created_at AS createdAt, i.solved_at AS solvedAt,
              i.author_id AS authorId, u.name AS authorName, j.id AS jobId, j.status AS jobStatus,
              j.customer_id AS jobOwnerId, o.start_date AS startDate,
              CASE WHEN o.id IS NOT NULL AND j.status IN ('in_progress', 'completed') THEN ${AGREED_PRICE} END AS price,
              (SELECT COUNT(*) FROM issue_supporters s WHERE s.issue_id = i.id) AS supporters,
              EXISTS (SELECT 1 FROM issue_supporters s WHERE s.issue_id = i.id AND s.user_id = ?) AS isSupporting
       FROM building_issues i JOIN users u ON u.id = i.author_id
       LEFT JOIN jobs j ON j.id = i.job_id LEFT JOIN offers o ON o.id = j.accepted_offer_id
       WHERE i.building_id = ? ORDER BY i.id DESC`,
    )
    .all(userId, buildingId) as unknown as IssueRow[]

  return rows.map(({ authorId, solvedAt: _solvedAt, jobStatus: _jobStatus, jobOwnerId, ...issue }, index) => ({
    ...issue,
    status: getStatus(rows[index]),
    isMine: authorId === userId,
    isSupporting: issue.isSupporting === 1,
    // Only the neighbour who posted the job can open it.
    jobId: jobOwnerId === userId ? issue.jobId : null,
    pricePerPerson: issue.price === null ? null : Math.ceil(issue.price / Math.max(issue.supporters, 1)),
  }))
}

export function getBuilding(userId: number): Building | null {
  const id = findBuildingId(userId)
  if (!id) return null
  const building = db.prepare('SELECT name, city, code FROM buildings WHERE id = ?').get(id)
  const members = db
    .prepare('SELECT u.name FROM building_members m JOIN users u ON u.id = m.user_id WHERE m.building_id = ? ORDER BY u.name')
    .all(id)
    .map((row) => String(row.name))
  return { ...building, members, issues: listIssues(id, userId) } as Building
}

export function addIssue(userId: number, issue: { title: string; category: Category; description: string }) {
  const buildingId = requireBuildingId(userId)
  const { lastInsertRowid } = db
    .prepare(
      `INSERT INTO building_issues (building_id, author_id, category, title, description, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .run(buildingId, userId, issue.category, issue.title, issue.description, timestamp())
  setSupport(userId, Number(lastInsertRowid), true)
  return Number(lastInsertRowid)
}

export function findIssue(userId: number, issueId: number) {
  const issue = listIssues(requireBuildingId(userId), userId).find(({ id }) => id === issueId)
  if (!issue) throw new HttpError(404, 'This problem is not in your building')
  return issue
}

export function setSupport(userId: number, issueId: number, isSupporting: boolean) {
  const { status } = findIssue(userId, issueId)
  // The price is split between supporters, so they cannot change after that.
  if (status === 'agreed' || status === 'fixed') throw new HttpError(409, 'The price is already agreed and split')
  const sql = isSupporting
    ? 'INSERT OR IGNORE INTO issue_supporters (issue_id, user_id) VALUES (?, ?)'
    : 'DELETE FROM issue_supporters WHERE issue_id = ? AND user_id = ?'
  db.prepare(sql).run(issueId, userId)
}

export function solveIssue(userId: number, issueId: number) {
  const issue = findIssue(userId, issueId)
  if (!issue.isMine) throw new HttpError(403, 'Only the neighbour who reported this can close it')
  if (issue.status !== 'reported') throw new HttpError(409, 'A job was already posted for this')
  db.prepare('UPDATE building_issues SET solved_at = ? WHERE id = ?').run(timestamp(), issueId)
}

/** Call it before posting a job for an issue, so two neighbours never both do it. */
export function checkCanPost(userId: number, issueId: number) {
  if (findIssue(userId, issueId).status !== 'reported') throw new HttpError(409, 'A neighbour already posted a job for this')
}

export function linkJob(issueId: number, jobId: number) {
  db.prepare('UPDATE building_issues SET job_id = ? WHERE id = ?').run(jobId, issueId)
}
