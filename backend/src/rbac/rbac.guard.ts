import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { PERMISSIONS_KEY, type PermissionKey } from './permissions'

@Injectable()
export class RbacGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext) {
    const required =
      (Reflect.getMetadata(PERMISSIONS_KEY, context.getHandler()) as PermissionKey[] | undefined) ??
      (Reflect.getMetadata(PERMISSIONS_KEY, context.getClass()) as PermissionKey[] | undefined)
    if (!required?.length) return true

    const req = context.switchToHttp().getRequest()
    const user = req.user as { userId: string; tenantKey: string } | undefined
    const tenantKey = req.headers['x-tenant-key'] || req.headers['x-tenant'] || user?.tenantKey
    if (!user?.userId || !tenantKey) throw new ForbiddenException('Missing tenant or user')

    const tenant = await this.prisma.tenant.findUnique({ where: { key: String(tenantKey) } })
    if (!tenant) throw new ForbiddenException('Invalid tenant')

    const membership = await this.prisma.membership.findUnique({
      where: { tenantId_userId: { tenantId: tenant.id, userId: user.userId } },
      include: { role: true },
    })
    if (!membership) throw new ForbiddenException('No tenant access')

    const perms = new Set(membership.role.permissions as PermissionKey[])
    const hasAll = required.every((p: PermissionKey) => perms.has(p) || perms.has('platform_admin'))
    if (!hasAll) throw new ForbiddenException('Insufficient permissions')
    return true
  }
}

