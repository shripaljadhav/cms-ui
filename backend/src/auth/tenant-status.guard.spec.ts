import { ForbiddenException } from '@nestjs/common'
import { PermissionKey } from '@prisma/client'
import { TenantStatusGuard } from './tenant-status.guard'

describe('TenantStatusGuard', () => {
  const userId = 'user-1'
  const makeCtx = (path: string, tenantKey: string, query?: Record<string, string>) =>
    ({
      switchToHttp: () => ({
        getRequest: () => ({
          path,
          query: query ?? {},
          headers: { 'x-tenant-key': tenantKey },
          user: { userId, tenantKey: 'demo' },
        }),
      }),
      getHandler: () => ({}),
      getClass: () => ({}),
    }) as any

  it('allows active tenant', async () => {
    const prisma = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ id: 't1', disabled: false }),
      },
      membership: { findUnique: jest.fn(), findFirst: jest.fn() },
    }
    const guard = new TenantStatusGuard(prisma as any)
    await expect(guard.canActivate(makeCtx('/api/content', 'demo'))).resolves.toBe(true)
  })

  it('forbids disabled tenant for non–platform-admin', async () => {
    const prisma = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ id: 't1', disabled: true }),
      },
      membership: {
        findUnique: jest.fn().mockResolvedValue({
          role: { permissions: [PermissionKey.content_read] },
        }),
        findFirst: jest.fn().mockResolvedValue(null),
      },
    }
    const guard = new TenantStatusGuard(prisma as any)
    await expect(guard.canActivate(makeCtx('/api/content', 'acme'))).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('allows platform route when user has platform_admin on another tenant', async () => {
    const prisma = {
      tenant: {
        findUnique: jest.fn().mockResolvedValue({ id: 't-acme', disabled: true }),
      },
      membership: {
        findUnique: jest.fn().mockResolvedValue({
          role: { permissions: [PermissionKey.content_read] },
        }),
        findFirst: jest.fn().mockResolvedValue({ id: 'm1' }),
      },
    }
    const guard = new TenantStatusGuard(prisma as any)
    await expect(guard.canActivate(makeCtx('/api/platform/feature-flags', 'acme'))).resolves.toBe(true)
  })
})
