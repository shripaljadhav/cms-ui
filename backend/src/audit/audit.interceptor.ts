import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common'
import { Observable, tap } from 'rxjs'
import { resolveEffectiveTenantKey } from '../common/http-tenant-context'
import { REQUEST_ID_HEADER } from '../common/middleware/correlation-id.middleware'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(private readonly prisma: PrismaService) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const http = context.switchToHttp()
    const req = http.getRequest()
    const method = String(req.method || 'GET').toUpperCase()

    // Only mutations
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return next.handle()
    }

    const path = String(req.originalUrl || req.url || '')
    const actorEmail = String(req.user?.email ?? 'unknown')
    const actorUserId = req.user?.userId ? String(req.user.userId) : null
    const tenantKey = resolveEffectiveTenantKey(req, req.user?.tenantKey)
    const target = req.params?.id ? String(req.params.id) : null
    const rid = req.headers[REQUEST_ID_HEADER]
    const requestId = typeof rid === 'string' && rid.trim() ? rid.trim().slice(0, 128) : undefined

    return next.handle().pipe(
      tap({
        next: async () => {
          if (!tenantKey) return
          const tenant = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
          if (!tenant) return

          await this.prisma.auditEvent.create({
            data: {
              tenantId: tenant.id,
              actor: actorEmail,
              actorUserId: actorUserId ?? undefined,
              action: `${method} ${path.split('?')[0]}`,
              target: target ?? undefined,
              ip: req.ip,
              metadata: {
                handler: context.getHandler()?.name,
                controller: context.getClass()?.name,
                ...(requestId ? { requestId } : {}),
              },
            },
          })
        },
      }),
    )
  }
}

