import type { NextFunction, Request, Response } from 'express'
import { HttpError } from './errors.ts'

/** Limits how often one address may call a route, to slow down password guessing. */
export function rateLimit(maxRequests: number, windowMs: number) {
  const visits = new Map<string, { count: number; resetAt: number }>()

  return (req: Request, _res: Response, next: NextFunction) => {
    const now = Date.now()
    for (const [key, visit] of visits) {
      if (visit.resetAt <= now) visits.delete(key)
    }

    const key = req.ip ?? 'unknown'
    const visit = visits.get(key) ?? { count: 0, resetAt: now + windowMs }
    visit.count += 1
    visits.set(key, visit)

    if (visit.count > maxRequests) throw new HttpError(429, 'Too many attempts. Try again in a few minutes.')
    next()
  }
}
