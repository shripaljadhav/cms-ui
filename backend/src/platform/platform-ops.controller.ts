import { Body, Controller, Get, Post, Query } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

const ADAPTER_CATALOG = [
  { id: 'drm-widevine', category: 'DRM', name: 'Widevine / PlayReady', vendor: 'Google / Microsoft', status: 'certified' },
  { id: 'ads-gam', category: 'Ad server', name: 'Google Ad Manager', vendor: 'Google', status: 'connected' },
  { id: 'billing-stripe', category: 'Billing', name: 'Stripe', vendor: 'Stripe', status: 'connected' },
  { id: 'billing-rzp', category: 'Billing', name: 'Razorpay', vendor: 'Razorpay', status: 'connected' },
  { id: 'search-os', category: 'Search', name: 'OpenSearch', vendor: 'AWS / OpenSearch', status: 'planned' },
  { id: 'warehouse-ch', category: 'Analytics', name: 'ClickHouse', vendor: 'ClickHouse', status: 'planned' },
]

@Controller('/api/platform')
export class PlatformOpsController {
  constructor(private readonly prisma: PrismaService) {}

  @RequirePermissions('platform_admin')
  @Get('system-health')
  async systemHealth(@Query('tenant') tenantKey = 'demo') {
    const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
    const [tenantCount, userCount, jobQueued, jobFailed, webhookFailed, tenants] = await Promise.all([
      this.prisma.tenant.count(),
      this.prisma.user.count(),
      this.prisma.pipelineJob.count({ where: { status: { in: ['queued', 'running'] } } }),
      this.prisma.pipelineJob.count({ where: { status: 'failed', updatedAt: { gte: since } } }),
      this.prisma.webhookDelivery.count({
        where: { status: 'failed', createdAt: { gte: since } },
      }),
      this.prisma.tenant.findMany({ select: { key: true, name: true }, orderBy: { name: 'asc' } }),
    ])

    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    const tenantScopedFailures = t
      ? await this.prisma.pipelineJob.count({
          where: { tenantId: t.id, status: 'failed', updatedAt: { gte: since } },
        })
      : 0

    return {
      api: { ok: true, checkedAt: new Date().toISOString() },
      platform: {
        tenants: tenantCount,
        staffUsers: userCount,
        tenantDirectory: tenants,
      },
      pipeline: {
        jobsActiveOrQueued: jobQueued,
        jobsFailedLast24hGlobal: jobFailed,
        jobsFailedLast24hTenant: tenantScopedFailures,
      },
      webhooks: {
        deliveriesFailedLast24h: webhookFailed,
      },
    }
  }

  @RequirePermissions('platform_admin')
  @Get('adapters')
  adapters() {
    return ADAPTER_CATALOG
  }

  @RequirePermissions('platform_admin')
  @Post('break-glass/requests')
  async breakGlass(
    @Query('tenant') tenantKey = 'demo',
    @Body() body: { reason: string; requestedBy: string; durationMinutes?: number },
  ) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) return { ok: false, error: 'Tenant not found' }

    await this.prisma.auditEvent.create({
      data: {
        tenantId: t.id,
        actor: body.requestedBy ?? 'unknown',
        action: 'platform.break_glass.requested',
        target: 'tenant',
        metadata: {
          reason: body.reason ?? '',
          durationMinutes: body.durationMinutes ?? 60,
        } as object,
      },
    })

    return {
      ok: true,
      message: 'Break-glass request recorded; production would enforce MFA + ticket linkage.',
      expiresAt: new Date(Date.now() + (body.durationMinutes ?? 60) * 60 * 1000).toISOString(),
    }
  }
}
