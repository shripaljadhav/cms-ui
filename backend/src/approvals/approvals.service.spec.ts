import { ForbiddenException } from '@nestjs/common'
import { ApprovalStatus } from '@prisma/client'
import { ApprovalsService } from './approvals.service'

describe('ApprovalsService four-eyes', () => {
  const oldEnv = process.env.REQUIRE_APPROVAL_SENSITIVE_CONFIG

  afterEach(() => {
    process.env.REQUIRE_APPROVAL_SENSITIVE_CONFIG = oldEnv
  })

  it('rejects approve when reviewer equals requester in strict mode', async () => {
    process.env.REQUIRE_APPROVAL_SENSITIVE_CONFIG = '1'

    const tenant = { id: 't1', key: 'demo' }
    const prisma = {
      tenant: { findUnique: jest.fn().mockResolvedValue(tenant) },
      approvalRequest: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'a1',
          tenantId: 't1',
          status: ApprovalStatus.requested,
          requestedBy: 'admin@demo.local',
          action: 'feature_flag.patch',
          targetId: 'f1',
          payload: { enabled: true },
          expiresAt: new Date(Date.now() + 3600_000),
        }),
      },
    }

    const svc = new ApprovalsService(prisma as any)
    await expect(svc.approve('demo', 'a1', 'admin@demo.local', 'ok')).rejects.toBeInstanceOf(ForbiddenException)
  })
})
