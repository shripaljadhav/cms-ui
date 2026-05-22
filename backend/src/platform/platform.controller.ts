import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { PermissionKey, Prisma } from '@prisma/client'
import { z } from 'zod'
import { PrismaService } from '../prisma/prisma.service'
import { assertSensitiveDirectEditBlocked } from '../approvals/sensitive-guard'
import { RequirePermissions } from '../rbac/permissions'
import { WebhooksService } from './webhooks.service'

const CreateWebhookDto = z.object({
  url: z.string().url(),
  events: z.string().min(1),
  secret: z.string().min(4),
})

const PatchWebhookDto = z.object({
  url: z.string().url().optional(),
  events: z.string().min(1).optional(),
  secret: z.string().min(4).optional(),
  active: z.boolean().optional(),
})

const CreateTenantDto = z.object({
  key: z
    .string()
    .min(2)
    .max(40)
    .regex(/^[a-z0-9][a-z0-9-]*$/, 'Use lowercase letters, numbers, and hyphens (e.g. acme-streaming)'),
  name: z.string().min(1).max(160),
})

const PatchFeatureFlagDto = z.object({
  enabled: z.boolean().optional(),
  rollout: z.number().int().min(0).max(100).optional(),
  cohort: z.string().max(120).optional().nullable(),
  owner: z.string().max(120).optional().nullable(),
})

const NEW_TENANT_ADMIN_PERMISSIONS: PermissionKey[] = [
  PermissionKey.platform_admin,
  PermissionKey.content_read,
  PermissionKey.content_write,
  PermissionKey.pipeline_read,
  PermissionKey.pipeline_write,
  PermissionKey.distribution_read,
  PermissionKey.distribution_write,
  PermissionKey.monetization_read,
  PermissionKey.monetization_write,
  PermissionKey.ops_read,
  PermissionKey.ops_write,
]

@Controller('/api/platform')
export class PlatformController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly webhooks: WebhooksService,
  ) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('platform_admin')
  @Get('/webhooks')
  async listWebhooks(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const endpoints = await this.prisma.webhookEndpoint.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'asc' },
      include: { deliveries: { orderBy: { createdAt: 'desc' }, take: 1 } },
    })

    return endpoints.map((ep) => ({
      id: ep.id,
      url: ep.url,
      events: ep.events,
      active: ep.active,
      secret: ep.secret ? '••••••••' : '',
      lastDelivery: ep.deliveries[0]?.status ? `${ep.deliveries[0].status}${ep.deliveries[0].lastStatus ? ` (${ep.deliveries[0].lastStatus})` : ''}` : '—',
    }))
  }

  @RequirePermissions('platform_admin')
  @Post('/webhooks')
  async createWebhook(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateWebhookDto.parse(body)
    return this.prisma.webhookEndpoint.create({
      data: { tenantId: t.id, url: dto.url, events: dto.events, secret: dto.secret, active: true },
    })
  }

  @RequirePermissions('platform_admin')
  @Patch('/webhooks/:id')
  async patchWebhook(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.webhookEndpoint.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Webhook not found')
    const dto = PatchWebhookDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.webhookEndpoint.update({ where: { id }, data: dto })
  }

  @RequirePermissions('platform_admin')
  @Delete('/webhooks/:id')
  async deleteWebhook(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.webhookEndpoint.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Webhook not found')
    await this.prisma.webhookEndpoint.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('platform_admin')
  @Get('/webhook-deliveries')
  async listDeliveries(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.webhookDelivery.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  }

  @RequirePermissions('platform_admin')
  @Post('/webhooks/test')
  async testWebhook(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    await this.webhooks.enqueueEvent({
      tenantId: t.id,
      event: 'title.published',
      payload: { titleId: 'CNT-1001', note: 'Manual test from CMS' },
    })
    return { ok: true }
  }

  @RequirePermissions('platform_admin')
  @Get('/integrations')
  async integrations(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.integrationConnection.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'asc' },
    })
  }

  @RequirePermissions('platform_admin')
  @Get('/tenants')
  async listTenants() {
    return this.prisma.tenant.findMany({
      orderBy: { name: 'asc' },
      select: {
        id: true,
        key: true,
        name: true,
        disabled: true,
        disabledAt: true,
        primaryDomain: true,
        createdAt: true,
        _count: { select: { tenantDomains: true, tenantSecrets: true } },
      },
    })
  }

  @RequirePermissions('platform_admin')
  @Post('/tenants')
  async createTenant(@Body() body: unknown) {
    const dto = CreateTenantDto.parse(body)
    const existing = await this.prisma.tenant.findUnique({ where: { key: dto.key } })
    if (existing) throw new ConflictException(`Tenant key "${dto.key}" is already in use`)
    return this.prisma.$transaction(async (tx) => {
      const created = await tx.tenant.create({
        data: { key: dto.key, name: dto.name.trim() },
        select: { id: true, key: true, name: true, createdAt: true, disabled: true },
      })
      await tx.tenantQuota.create({ data: { tenantId: created.id } })
      await tx.role.create({
        data: {
          tenantId: created.id,
          name: 'Admin',
          permissions: NEW_TENANT_ADMIN_PERMISSIONS,
        },
      })
      return created
    })
  }

  @RequirePermissions('platform_admin')
  @Get('/feature-flags/audit')
  async listFeatureFlagAudit(@Query('tenant') tenant = 'demo', @Query('limit') limit?: string) {
    const t = await this.tenantRow(tenant)
    const take = Math.min(Math.max(limit ? Number(limit) : 80, 1), 200)
    const rows = await this.prisma.auditEvent.findMany({
      where: {
        tenantId: t.id,
        action: { contains: '/feature-flags' },
      },
      orderBy: { time: 'desc' },
      take,
    })
    return rows.map((r) => ({
      time: r.time.toISOString().replace('T', ' ').slice(0, 19),
      actor: r.actor,
      action: r.action,
      target: r.target ?? '—',
      ip: r.ip ?? '—',
    }))
  }

  @RequirePermissions('platform_admin')
  @Get('/feature-flags')
  async listFeatureFlags(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const flags = await this.prisma.featureFlag.findMany({
      where: { tenantId: t.id },
      orderBy: { key: 'asc' },
    })
    return flags.map((f) => {
      const meta = f.metadata as Record<string, string> | null | undefined
      return {
        id: f.id,
        key: f.key,
        enabled: f.enabled,
        rollout: `${f.rollout}%`,
        rolloutPct: f.rollout,
        cohort: meta?.cohort ?? '—',
        owner: meta?.owner ?? '—',
      }
    })
  }

  @RequirePermissions('platform_admin')
  @Patch('/feature-flags/:id')
  async patchFeatureFlag(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: unknown,
  ) {
    assertSensitiveDirectEditBlocked(
      'Feature flag changes',
      'POST /api/approvals with action "feature_flag.patch", targetType "FeatureFlag", targetId set to this flag id, payload matching your intended PATCH body. A different operator must PATCH /api/approvals/:id/approve. Set REQUIRE_APPROVAL_SENSITIVE_CONFIG=0 to allow direct edits (dev only).',
    )
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.featureFlag.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Feature flag not found')
    const dto = PatchFeatureFlagDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')

    const meta = { ...((existing.metadata as Record<string, unknown> | null) ?? {}) }
    if (dto.cohort !== undefined) {
      if (dto.cohort === null || dto.cohort === '') delete meta.cohort
      else meta.cohort = dto.cohort
    }
    if (dto.owner !== undefined) {
      if (dto.owner === null || dto.owner === '') delete meta.owner
      else meta.owner = dto.owner
    }

    const updateData: Prisma.FeatureFlagUpdateInput = {}
    if (dto.enabled !== undefined) updateData.enabled = dto.enabled
    if (dto.rollout !== undefined) updateData.rollout = dto.rollout
    if (dto.cohort !== undefined || dto.owner !== undefined) {
      updateData.metadata = meta as Prisma.InputJsonValue
    }

    const updated = await this.prisma.featureFlag.update({
      where: { id },
      data: updateData,
    })

    const m = updated.metadata as Record<string, string> | null | undefined
    return {
      id: updated.id,
      key: updated.key,
      enabled: updated.enabled,
      rollout: `${updated.rollout}%`,
      rolloutPct: updated.rollout,
      cohort: m?.cohort ?? '—',
      owner: m?.owner ?? '—',
    }
  }
}

