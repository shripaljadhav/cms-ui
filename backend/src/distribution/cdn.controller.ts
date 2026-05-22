import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { z } from 'zod'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

const ProviderDto = z.object({
  name: z.string().min(1),
  regions: z.array(z.string()),
  protocols: z.array(z.string()),
  costPerGB: z.number().optional(),
  status: z.string().optional(),
  credentials: z.any().optional().nullable(),
})

const RoutingRuleDto = z.object({
  providerId: z.string().min(1),
  conditions: z.any(),
  priority: z.number().int().optional(),
  enabled: z.boolean().optional(),
})

@Controller('/api/distribution/cdn')
export class CdnController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('distribution_read')
  @Get('providers')
  async listProviders(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.cDNProvider.findMany({
      where: { tenantId: t.id },
      orderBy: { name: 'asc' },
      include: { routingRules: { orderBy: { priority: 'asc' } } },
    })
  }

  @RequirePermissions('distribution_write')
  @Post('providers')
  async createProvider(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = ProviderDto.parse(body)
    return this.prisma.cDNProvider.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        regions: dto.regions,
        protocols: dto.protocols,
        costPerGB: dto.costPerGB ?? 0,
        status: dto.status ?? 'active',
        credentials: dto.credentials ?? undefined,
      },
    })
  }

  @RequirePermissions('distribution_write')
  @Patch('providers/:id')
  async patchProvider(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.cDNProvider.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('CDN provider not found')
    const dto = ProviderDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.cDNProvider.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_read')
  @Get('routing-rules')
  async listRules(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.cDNRoutingRule.findMany({
      where: { tenantId: t.id },
      orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
      include: { provider: true },
    })
  }

  @RequirePermissions('distribution_write')
  @Post('routing-rules')
  async createRule(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = RoutingRuleDto.parse(body)
    const prov = await this.prisma.cDNProvider.findFirst({
      where: { id: dto.providerId, tenantId: t.id },
    })
    if (!prov) throw new NotFoundException('Provider not found')
    return this.prisma.cDNRoutingRule.create({
      data: {
        tenantId: t.id,
        providerId: dto.providerId,
        conditions: dto.conditions,
        priority: dto.priority ?? 0,
        enabled: dto.enabled ?? true,
      },
    })
  }

  @RequirePermissions('distribution_write')
  @Patch('routing-rules/:id')
  async patchRule(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.cDNRoutingRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Routing rule not found')
    const dto = RoutingRuleDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.cDNRoutingRule.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_write')
  @Delete('routing-rules/:id')
  async deleteRule(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.cDNRoutingRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Routing rule not found')
    await this.prisma.cDNRoutingRule.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('distribution_read')
  @Get('health')
  async health(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const providers = await this.prisma.cDNProvider.findMany({
      where: { tenantId: t.id },
      orderBy: { name: 'asc' },
    })
    const now = new Date()
    const out = []
    for (let i = 0; i < providers.length; i++) {
      const p = providers[i]
      const seed = (p.id.charCodeAt(0) + i * 17 + Math.floor(now.getTime() / 3_600_000)) % 1000
      const row = {
        providerId: p.id,
        name: p.name,
        status: p.status,
        cacheHitRatio: Math.min(0.97, 0.78 + (seed % 15) * 0.01),
        originHitRate: Math.min(0.25, 0.06 + (seed % 8) * 0.01),
        errorRate: Math.min(0.02, 0.0008 + (seed % 9) * 0.0004),
        p95LatencyMs: 95 + (seed % 40) + i * 12,
        egressGBMonth: 3800 + (seed % 500) + i * 180,
        sampledAt: now.toISOString(),
      }
      await this.prisma.cDNProvider.update({
        where: { id: p.id },
        data: {
          healthMetricsCache: row as object,
          healthMetricsCachedAt: now,
        },
      })
      out.push(row)
    }
    return out
  }

  @RequirePermissions('distribution_read')
  @Get('failover-log')
  async failoverLog(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.cDNFailoverEvent.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
      take: 100,
    })
  }

  @RequirePermissions('distribution_read')
  @Get('cost-estimate')
  async costEstimate(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const providers = await this.prisma.cDNProvider.findMany({ where: { tenantId: t.id } })
    const totalEgress = 125_000
    return {
      month: new Date().toISOString().slice(0, 7),
      totalEgressGB: totalEgress,
      byProvider: providers.map((p) => ({
        providerId: p.id,
        name: p.name,
        estimatedCost: Math.round(totalEgress * (p.costPerGB || 0.02) * 0.33),
        costPerGB: p.costPerGB,
      })),
    }
  }

  @RequirePermissions('distribution_write')
  @Post('failover-policy')
  async failoverPolicyPlaceholder(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = z
      .object({
        fromProviderId: z.string().optional().nullable(),
        toProviderId: z.string().optional().nullable(),
        reason: z.string().min(1).default('operator_triggered'),
        metadata: z.any().optional(),
      })
      .parse(body ?? {})
    const ev = await this.prisma.cDNFailoverEvent.create({
      data: {
        tenantId: t.id,
        fromProviderId: dto.fromProviderId ?? null,
        toProviderId: dto.toProviderId ?? null,
        reason: dto.reason,
        metadata: dto.metadata ?? undefined,
      },
    })
    return { ok: true, id: ev.id, event: ev }
  }

  @RequirePermissions('distribution_write')
  @Post('overrides/:contentId')
  async cdnOverride(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { providerId: string | null },
  ) {
    const t = await this.tenantRow(tenant)
    const content = await this.prisma.content.findFirst({ where: { id: contentId, tenantId: t.id } })
    if (!content) throw new NotFoundException('Content not found')
    if (body.providerId != null && body.providerId !== '') {
      const prov = await this.prisma.cDNProvider.findFirst({
        where: { id: body.providerId, tenantId: t.id },
      })
      if (!prov) throw new NotFoundException('CDN provider not found')
    }
    const updated = await this.prisma.content.update({
      where: { id: contentId },
      data: {
        cdnOverrideProviderId:
          body.providerId && body.providerId !== '' ? body.providerId : null,
      },
      include: { cdnOverrideProvider: { select: { id: true, name: true } } },
    })
    return {
      ok: true,
      contentId,
      cdnOverrideProviderId: updated.cdnOverrideProviderId,
      cdnOverrideProvider: updated.cdnOverrideProvider,
    }
  }
}
