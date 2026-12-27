import type { NextFunction, Request, Response } from 'express'

/** An error that is safe to show to the user. */
export class HttpError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function notFound(_req: Request, _res: Response) {
  throw new HttpError(404, 'Not found')
}

// Express recognises error handlers by their four parameters.
export function errorHandler(error: unknown, _req: Request, res: Response, next: NextFunction) {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: error.message })
    return
  }
  // express.json() throws this when the body is not valid JSON.
  if (error instanceof SyntaxError && 'body' in error) {
    res.status(400).json({ error: 'Request body is not valid JSON' })
    return
  }
  console.error(error)
  res.status(500).json({ error: 'Something went wrong on our side' })
}
