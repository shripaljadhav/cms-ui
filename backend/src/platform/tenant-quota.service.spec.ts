import { ForbiddenException } from '@nestjs/common'
import { TenantQuotaService } from './tenant-quota.service'

describe('TenantQuotaService', () => {
  it('blocks new content when at maxAssets', async () => {
    const prisma = {
      tenantQuota: {
        findUnique: jest.fn().mockResolvedValue({ maxAssets: 2 }),
      },
      content: {
        count: jest.fn().mockResolvedValue(2),
      },
    }
    const svc = new TenantQuotaService(prisma as any)
    await expect(svc.assertCanCreateContent('t1')).rejects.toBeInstanceOf(ForbiddenException)
  })

  it('allows content when under maxAssets', async () => {
    const prisma = {
      tenantQuota: {
        findUnique: jest.fn().mockResolvedValue({ maxAssets: 10 }),
      },
      content: {
        count: jest.fn().mockResolvedValue(3),
      },
    }
    const svc = new TenantQuotaService(prisma as any)
    await expect(svc.assertCanCreateContent('t1')).resolves.toBeUndefined()
  })

  it('allows unlimited assets when maxAssets is null', async () => {
    const prisma = {
      tenantQuota: {
        findUnique: jest.fn().mockResolvedValue({ maxAssets: null }),
      },
      content: { count: jest.fn() },
    }
    const svc = new TenantQuotaService(prisma as any)
    await svc.assertCanCreateContent('t1')
    expect(prisma.content.count).not.toHaveBeenCalled()
  })
})
