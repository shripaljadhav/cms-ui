import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common'
import { PermissionKey } from '@prisma/client'
import type { Request } from 'express'
import { resolveEffectiveTenantKey } from '../common/http-tenant-context'
import { PrismaService } from '../prisma/prisma.service'
import { IS_PUBLIC_KEY } from './public.decorator'

/**
 * Blocks API usage against a disabled tenant unless the user is a platform admin
 * (on that tenant, or anywhere for /api/platform/* management routes).
 */
@Injectable()
export class TenantStatusGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const handler = context.getHandler()
    const cls = context.getClass()
    const isPublic =
      Reflect.getMetadata(IS_PUBLIC_KEY, handler) ?? Reflect.getMetadata(IS_PUBLIC_KEY, cls)
    if (isPublic) return true

    const req = context.switchToHttp().getRequest<Request>()
    const user = req.user as { userId: string; tenantKey: string } | undefined
    if (!user?.userId) return true

    const tenantKey = resolveEffectiveTenantKey(req, user.tenantKey)
    if (!tenantKey) return true

    const tenant = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!tenant || !tenant.disabled) return true

    const membershipOnTarget = await this.prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.userId } },
      include: { role: true },
    })
    const onTarget = (membershipOnTarget?.role.permissions ?? []).includes(PermissionKey.platform_admin)
    if (onTarget) return true

    const path = req.path ?? ''
    if (path.startsWith('/api/platform')) {
      const anyPlatformAdmin = await this.prisma.membership.findFirst({
        where: {
          userId: user.userId,
          role: { permissions: { has: PermissionKey.platform_admin } },
        },
      })
      if (anyPlatformAdmin) return true
    }

    throw new ForbiddenException('Tenant is disabled')
  }
}
