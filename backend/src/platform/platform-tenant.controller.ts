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
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { z } from 'zod'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'
import { encryptTenantSecret } from './tenant-secret-crypto'

const KeyParam = z.string().min(2).max(40)

const PatchTenantDto = z.object({
  name: z.string().min(1).max(160).optional(),
  disabled: z.boolean().optional(),
  primaryDomain: z.union([z.string().max(253), z.null()]).optional(),
  branding: z.any().optional().nullable(),
})

const PatchQuotaDto = z.object({
  maxAssets: z.union([z.number().int().positive(), z.null()]).optional(),
  maxProcessingMinutesMonth: z.union([z.number().int().positive(), z.null()]).optional(),
  maxEventsPerDay: z.union([z.number().int().positive(), z.null()]).optional(),
  allowedRegionCodes: z.array(z.string().min(1).max(32)).optional(),
})

const CreateDomainDto = z.object({
  hostname: z
    .string()
    .min(1)
    .max(253)
    .transform((s) => s.trim().toLowerCase()),
  isPrimary: z.boolean().optional(),
})

const PatchDomainDto = z.object({
  isPrimary: z.boolean().optional(),
  verified: z.boolean().optional(),
})

const UpsertSecretDto = z.object({
  name: z
    .string()
    .min(1)
    .max(64)
    .regex(/^[A-Za-z][A-Za-z0-9_]*$/, 'Use letters, numbers, underscore; start with a letter'),
  value: z.string().min(1).max(8192),
})

@Controller('/api/platform')
export class PlatformTenantController {
  constructor(private readonly prisma: PrismaService) {}

  private formatTenantDetail(t: {
    id: string
    key: string
    name: string
    disabled: boolean
    disabledAt: Date | null
    primaryDomain: string | null
    branding: Prisma.JsonValue | null
    quota: {
      maxAssets: number | null
      maxProcessingMinutesMonth: number | null
      maxEventsPerDay: number | null
      allowedRegionCodes: string[]
    } | null
    tenantDomains: { id: string; hostname: string; isPrimary: boolean; verified: boolean }[]
    tenantSecrets: { id: string; name: string; createdAt: Date; updatedAt: Date }[]
  }) {
    return {
      id: t.id,
      key: t.key,
      name: t.name,
      disabled: t.disabled,
      disabledAt: t.disabledAt?.toISOString() ?? null,
      primaryDomain: t.primaryDomain ?? null,
      branding: t.branding ?? null,
      quota: t.quota
        ? {
            maxAssets: t.quota.maxAssets,
            maxProcessingMinutesMonth: t.quota.maxProcessingMinutesMonth,
            maxEventsPerDay: t.quota.maxEventsPerDay,
            allowedRegionCodes: t.quota.allowedRegionCodes,
          }
        : null,
      domains: t.tenantDomains.map((d) => ({
        id: d.id,
        hostname: d.hostname,
        isPrimary: d.isPrimary,
        verified: d.verified,
      })),
      secrets: t.tenantSecrets.map((s) => ({
        id: s.id,
        name: s.name,
        createdAt: s.createdAt.toISOString(),
        updatedAt: s.updatedAt.toISOString(),
      })),
    }
  }

  private async loadTenantDetail(key: string) {
    KeyParam.parse(key)
    const t = await this.prisma.tenant.findUnique({
      where: { key },
      include: {
        quota: true,
        tenantDomains: { orderBy: { hostname: 'asc' } },
        tenantSecrets: { select: { id: true, name: true, createdAt: true, updatedAt: true } },
      },
    })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('platform_admin')
  @Get('/tenants/:tenantKey')
  async getTenant(@Param('tenantKey') tenantKey: string) {
    const t = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(t)
  }

  @RequirePermissions('platform_admin')
  @Patch('/tenants/:tenantKey')
  async patchTenant(@Param('tenantKey') tenantKey: string, @Body() body: unknown) {
    await this.loadTenantDetail(tenantKey)
    const dto = PatchTenantDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')

    const data: Prisma.TenantUpdateInput = {}
    if (dto.name !== undefined) data.name = dto.name.trim()
    if (dto.primaryDomain !== undefined) {
      data.primaryDomain =
        dto.primaryDomain === null || dto.primaryDomain.trim() === '' ? null : dto.primaryDomain.trim()
    }
    if (dto.branding !== undefined) {
      data.branding =
        dto.branding === null ? Prisma.DbNull : (dto.branding as Prisma.InputJsonValue)
    }
    if (dto.disabled !== undefined) {
      data.disabled = dto.disabled
      data.disabledAt = dto.disabled ? new Date() : null
    }

    await this.prisma.tenant.update({
      where: { key: tenantKey },
      data,
    })
    const t = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(t)
  }

  @RequirePermissions('platform_admin')
  @Patch('/tenants/:tenantKey/quota')
  async patchQuota(@Param('tenantKey') tenantKey: string, @Body() body: unknown) {
    const t = await this.loadTenantDetail(tenantKey)
    const dto = PatchQuotaDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')

    await this.prisma.tenantQuota.upsert({
      where: { tenantId: t.id },
      create: {
        tenantId: t.id,
        maxAssets: dto.maxAssets !== undefined ? dto.maxAssets : null,
        maxProcessingMinutesMonth:
          dto.maxProcessingMinutesMonth !== undefined ? dto.maxProcessingMinutesMonth : null,
        maxEventsPerDay: dto.maxEventsPerDay !== undefined ? dto.maxEventsPerDay : null,
        allowedRegionCodes: dto.allowedRegionCodes !== undefined ? dto.allowedRegionCodes : [],
      },
      update: {
        ...(dto.maxAssets !== undefined && { maxAssets: dto.maxAssets }),
        ...(dto.maxProcessingMinutesMonth !== undefined && {
          maxProcessingMinutesMonth: dto.maxProcessingMinutesMonth,
        }),
        ...(dto.maxEventsPerDay !== undefined && { maxEventsPerDay: dto.maxEventsPerDay }),
        ...(dto.allowedRegionCodes !== undefined && { allowedRegionCodes: dto.allowedRegionCodes }),
      },
    })
    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }

  @RequirePermissions('platform_admin')
  @Post('/tenants/:tenantKey/domains')
  async addDomain(@Param('tenantKey') tenantKey: string, @Body() body: unknown) {
    const t = await this.loadTenantDetail(tenantKey)
    const dto = CreateDomainDto.parse(body)

    const clash = await this.prisma.tenantDomain.findUnique({
      where: { tenantId_hostname: { tenantId: t.id, hostname: dto.hostname } },
    })
    if (clash) throw new ConflictException('Hostname already registered for this tenant')

    await this.prisma.$transaction(async (tx) => {
      if (dto.isPrimary) {
        await tx.tenantDomain.updateMany({
          where: { tenantId: t.id },
          data: { isPrimary: false },
        })
      }
      await tx.tenantDomain.create({
        data: {
          tenantId: t.id,
          hostname: dto.hostname,
          isPrimary: dto.isPrimary ?? false,
        },
      })
    })

    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }

  @RequirePermissions('platform_admin')
  @Patch('/tenants/:tenantKey/domains/:domainId')
  async patchDomain(
    @Param('tenantKey') tenantKey: string,
    @Param('domainId') domainId: string,
    @Body() body: unknown,
  ) {
    const t = await this.loadTenantDetail(tenantKey)
    const dto = PatchDomainDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')

    const row = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId: t.id },
    })
    if (!row) throw new NotFoundException('Domain not found')

    if (dto.isPrimary === true) {
      await this.prisma.$transaction([
        this.prisma.tenantDomain.updateMany({
          where: { tenantId: t.id },
          data: { isPrimary: false },
        }),
        this.prisma.tenantDomain.update({
          where: { id: domainId },
          data: { isPrimary: true, ...(dto.verified !== undefined ? { verified: dto.verified } : {}) },
        }),
      ])
    } else {
      await this.prisma.tenantDomain.update({
        where: { id: domainId },
        data: {
          ...(dto.isPrimary === false ? { isPrimary: false } : {}),
          ...(dto.verified !== undefined ? { verified: dto.verified } : {}),
        },
      })
    }

    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }

  @RequirePermissions('platform_admin')
  @Delete('/tenants/:tenantKey/domains/:domainId')
  async deleteDomain(@Param('tenantKey') tenantKey: string, @Param('domainId') domainId: string) {
    const t = await this.loadTenantDetail(tenantKey)
    const row = await this.prisma.tenantDomain.findFirst({
      where: { id: domainId, tenantId: t.id },
    })
    if (!row) throw new NotFoundException('Domain not found')
    await this.prisma.tenantDomain.delete({ where: { id: domainId } })
    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }

  @RequirePermissions('platform_admin')
  @Post('/tenants/:tenantKey/secrets')
  async upsertSecret(@Param('tenantKey') tenantKey: string, @Body() body: unknown) {
    const t = await this.loadTenantDetail(tenantKey)
    const dto = UpsertSecretDto.parse(body)
    const ciphertext = encryptTenantSecret(dto.value)
    await this.prisma.tenantSecret.upsert({
      where: { tenantId_name: { tenantId: t.id, name: dto.name } },
      create: { tenantId: t.id, name: dto.name, ciphertext },
      update: { ciphertext },
    })
    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }

  @RequirePermissions('platform_admin')
  @Delete('/tenants/:tenantKey/secrets/:secretId')
  async deleteSecret(@Param('tenantKey') tenantKey: string, @Param('secretId') secretId: string) {
    const t = await this.loadTenantDetail(tenantKey)
    const row = await this.prisma.tenantSecret.findFirst({
      where: { id: secretId, tenantId: t.id },
    })
    if (!row) throw new NotFoundException('Secret not found')
    await this.prisma.tenantSecret.delete({ where: { id: secretId } })
    const fresh = await this.loadTenantDetail(tenantKey)
    return this.formatTenantDetail(fresh)
  }
}
