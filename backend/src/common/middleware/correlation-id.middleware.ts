import { randomUUID } from 'crypto'
import { Injectable, NestMiddleware } from '@nestjs/common'
import type { NextFunction, Request, Response } from 'express'

export const REQUEST_ID_HEADER = 'x-request-id'

/**
 * Propagates or assigns a request correlation id for tracing (logs, support, audit correlation).
 */
@Injectable()
export class CorrelationIdMiddleware implements NestMiddleware {
  use(req: Request, res: Response, next: NextFunction) {
    const incoming =
      req.headers[REQUEST_ID_HEADER] ?? req.headers['x-correlation-id'] ?? req.headers['x-trace-id']
    const id = typeof incoming === 'string' && incoming.trim() ? incoming.trim().slice(0, 128) : randomUUID()
    req.headers[REQUEST_ID_HEADER] = id
    res.setHeader(REQUEST_ID_HEADER, id)
    next()
  }
}
