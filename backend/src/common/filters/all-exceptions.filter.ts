import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common'
import type { Request, Response } from 'express'
import { REQUEST_ID_HEADER } from '../middleware/correlation-id.middleware'

/**
 * Ensures every HTTP response is JSON with a stable shape and logs unexpected errors.
 * HttpException bodies keep their status; unknown errors become 500 with a safe message.
 */
@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger(AllExceptionsFilter.name)

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp()
    const response = ctx.getResponse<Response>()
    const request = ctx.getRequest<Request>()

    let status = HttpStatus.INTERNAL_SERVER_ERROR
    let message = 'Internal server error'
    let errorName = 'InternalServerError'

    if (exception instanceof HttpException) {
      status = exception.getStatus()
      const res = exception.getResponse()
      if (typeof res === 'string') {
        message = res
      } else if (res && typeof res === 'object' && 'message' in res) {
        const m = (res as { message: string | string[] }).message
        message = Array.isArray(m) ? m.filter(Boolean).join('; ') : String(m)
      } else {
        message = exception.message
      }
      if (res && typeof res === 'object' && res !== null && 'error' in res && typeof (res as { error: unknown }).error === 'string') {
        errorName = String((res as { error: string }).error).replace(/\s+/g, '')
      } else {
        errorName = HttpException.name
      }
    } else if (exception instanceof Error) {
      this.logger.error(`${request.method} ${request.url} — ${exception.message}`, exception.stack)
      const isProd = process.env.NODE_ENV === 'production'
      message = isProd ? 'Internal server error' : exception.message
      errorName = exception.name || 'Error'
    } else {
      this.logger.error('Non-Error exception', exception as object)
    }

    const requestIdHeader = request.headers[REQUEST_ID_HEADER]
    const requestId =
      typeof requestIdHeader === 'string' && requestIdHeader.trim() ? requestIdHeader : undefined

    response.status(status).json({
      statusCode: status,
      message,
      error: errorName,
      path: request.url,
      timestamp: new Date().toISOString(),
      ...(requestId ? { requestId } : {}),
    })
  }
}
