import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

export type PlatformLimits = {
  atv: { enabled: boolean; limit: number }
  mobile: { enabled: boolean; limit: number }
  tablet: { enabled: boolean; limit: number }
  web: { enabled: boolean; limit: number }
}

export const DEFAULT_PLATFORMS: PlatformLimits = {
  atv: { enabled: false, limit: 0 },
  mobile: { enabled: true, limit: 3 },
  tablet: { enabled: true, limit: 3 },
  web: { enabled: true, limit: 3 },
}

function parseOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) return undefined
  if (value === null || String(value).trim() === '') return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) throw new BadRequestException('Invalid date')
  return d
}

export function normalizePlatforms(raw: unknown): PlatformLimits {
  const base = { ...DEFAULT_PLATFORMS }
  if (!raw || typeof raw !== 'object') return base
  const o = raw as Record<string, { enabled?: boolean; limit?: number }>
  for (const key of ['atv', 'mobile', 'tablet', 'web'] as const) {
    if (o[key]) {
      base[key] = {
        enabled: Boolean(o[key].enabled),
        limit: Math.max(0, Math.floor(Number(o[key].limit ?? 0))),
      }
    }
  }
  return base
}

function devicesSummary(platforms: PlatformLimits): string {
  const parts: string[] = []
  for (const [k, v] of Object.entries(platforms)) {
    if (v.enabled) parts.push(`${k} (${v.limit})`)
  }
  return parts.length ? parts.join(', ') : 'No platforms'
}

@Injectable()
export class ProductPacksService {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  private formatPack(row: {
    id: string
    packType: string
    name: string
    details: string | null
    status: string
    published: boolean
    concurrency: number
    platforms: unknown
    commissionStart: Date | null
    commissionEnd: Date | null
    price: string | null
    quality: string | null
    devices: string | null
    access: string | null
    createdByLabel: string | null
    modifiedByLabel: string | null
    adScenarioId: string | null
    createdAt: Date
    updatedAt: Date
    entitlement: {
      allInclusive: boolean
      partnerNames: string[]
      vodContentIds: string[]
      liveChannelIds: string[]
    } | null
  }) {
    const platforms = normalizePlatforms(row.platforms)
    return {
      ...row,
      platforms,
      packDetails: row.details ?? devicesSummary(platforms),
      hasEntitlement: Boolean(row.entitlement),
      entitlement: row.entitlement ?? null,
    }
  }

  /** Keep SubscriptionPlan + default EntitlementRule in sync for playback preview. */
  private async syncPlaybackFromPack(
    tenantId: string,
    pack: {
      name: string
      price: string | null
      quality: string | null
      devices: string | null
      access: string | null
      status: string
      published: boolean
      platforms: PlatformLimits
      entitlement: {
        allInclusive: boolean
        partnerNames: string[]
        vodContentIds: string[]
        liveChannelIds: string[]
      } | null
    },
    actorLabel: string,
  ) {
    const planStatus = pack.published && pack.status === 'active' ? 'Active' : 'Inactive'
    const price = pack.price?.trim() || '—'
    const quality = pack.quality?.trim() || 'HD'
    const devices = pack.devices?.trim() || devicesSummary(pack.platforms)
    const access = pack.access?.trim() || 'Catalog per content entitlement'

    await this.prisma.subscriptionPlan.upsert({
      where: { tenantId_name: { tenantId, name: pack.name } },
      create: {
        tenantId,
        name: pack.name,
        price,
        quality,
        devices,
        access,
        status: planStatus,
        featured: false,
      },
      update: { price, quality, devices, access, status: planStatus },
    })

    const ent = pack.entitlement
    if (!ent || ent.allInclusive) {
      await this.prisma.entitlementRule.deleteMany({
        where: { tenantId, plan: pack.name },
      })
      if (ent?.allInclusive) {
        await this.prisma.entitlementRule.create({
          data: {
            tenantId,
            plan: pack.name,
            regions: 'Global',
            devices,
            access: 'All inclusive catalogue',
          },
        })
      }
      return
    }

    const regions =
      ent.vodContentIds.length || ent.liveChannelIds.length || ent.partnerNames.length
        ? 'IN'
        : 'Global'
    await this.prisma.entitlementRule.deleteMany({ where: { tenantId, plan: pack.name } })
    await this.prisma.entitlementRule.create({
      data: {
        tenantId,
        plan: pack.name,
        regions,
        devices,
        access: [
          ent.partnerNames.length ? `Partners: ${ent.partnerNames.join(', ')}` : null,
          ent.vodContentIds.length ? `VOD: ${ent.vodContentIds.length} titles` : null,
          ent.liveChannelIds.length ? `Live: ${ent.liveChannelIds.length} channels` : null,
        ]
          .filter(Boolean)
          .join(' · ') || pack.access || 'Scoped catalogue',
      },
    })
  }

  async list(tenantKey: string, filters?: { packType?: string; status?: string; title?: string }) {
    const t = await this.tenantRow(tenantKey)
    const where: Prisma.ProductPackWhereInput = { tenantId: t.id }
    if (filters?.packType?.trim()) where.packType = filters.packType.trim()
    if (filters?.status?.trim()) where.status = filters.status.trim().toLowerCase()
    if (filters?.title?.trim()) {
      where.name = { contains: filters.title.trim(), mode: 'insensitive' }
    }
    const rows = await this.prisma.productPack.findMany({
      where,
      include: { entitlement: true },
      orderBy: { updatedAt: 'desc' },
    })
    return rows.map((r) => this.formatPack(r))
  }

  async getOne(tenantKey: string, id: string) {
    const t = await this.tenantRow(tenantKey)
    const row = await this.prisma.productPack.findFirst({
      where: { id, tenantId: t.id },
      include: { entitlement: true },
    })
    if (!row) throw new NotFoundException('Product pack not found')
    return this.formatPack(row)
  }

  async create(
    tenantKey: string,
    body: {
      packType?: string
      name: string
      details?: string
      concurrency?: number
      platforms?: PlatformLimits
      commissionStart?: string
      commissionEnd?: string
      price?: string
      quality?: string
      devices?: string
      access?: string
      adScenarioId?: string | null
    },
    actorLabel = 'CMS',
  ) {
    const t = await this.tenantRow(tenantKey)
    const name = body.name.trim()
    if (!name) throw new BadRequestException('Pack name is required')
    const platforms = normalizePlatforms(body.platforms)
    const now = new Date()
    const row = await this.prisma.productPack.create({
      data: {
        tenantId: t.id,
        packType: body.packType?.trim() || 'companion_pack',
        name,
        details: body.details?.trim() || null,
        status: 'inactive',
        published: false,
        concurrency: Math.max(1, Math.floor(body.concurrency ?? 1)),
        platforms: platforms as unknown as Prisma.InputJsonValue,
        commissionStart: parseOptionalDate(body.commissionStart) ?? null,
        commissionEnd: parseOptionalDate(body.commissionEnd) ?? null,
        price: body.price?.trim() || null,
        quality: body.quality?.trim() || null,
        devices: body.devices?.trim() || devicesSummary(platforms),
        access: body.access?.trim() || null,
        adScenarioId: body.adScenarioId || null,
        createdByLabel: `${actorLabel} · ${now.toISOString().slice(0, 19).replace('T', ' ')}`,
        modifiedByLabel: `${actorLabel} · ${now.toISOString().slice(0, 19).replace('T', ' ')}`,
      },
      include: { entitlement: true },
    })
    await this.syncPlaybackFromPack(t.id, { ...row, platforms, entitlement: null }, actorLabel)
    return this.formatPack(row)
  }

  async update(
    tenantKey: string,
    id: string,
    body: Partial<{
      packType: string
      name: string
      details: string
      concurrency: number
      platforms: PlatformLimits
      commissionStart: string | null
      commissionEnd: string | null
      price: string
      quality: string
      devices: string
      access: string
      adScenarioId: string | null
    }>,
    actorLabel = 'CMS',
  ) {
    const t = await this.tenantRow(tenantKey)
    const existing = await this.prisma.productPack.findFirst({
      where: { id, tenantId: t.id },
      include: { entitlement: true },
    })
    if (!existing) throw new NotFoundException('Product pack not found')

    const platforms = body.platforms ? normalizePlatforms(body.platforms) : normalizePlatforms(existing.platforms)
    const nowLabel = `${actorLabel} · ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`
    const row = await this.prisma.productPack.update({
      where: { id },
      data: {
        packType: body.packType?.trim() ?? undefined,
        name: body.name?.trim() ?? undefined,
        details: body.details !== undefined ? body.details?.trim() || null : undefined,
        concurrency: body.concurrency !== undefined ? Math.max(1, Math.floor(body.concurrency)) : undefined,
        platforms: body.platforms ? (platforms as unknown as Prisma.InputJsonValue) : undefined,
        commissionStart: parseOptionalDate(body.commissionStart),
        commissionEnd: parseOptionalDate(body.commissionEnd),
        price: body.price !== undefined ? body.price?.trim() || null : undefined,
        quality: body.quality !== undefined ? body.quality?.trim() || null : undefined,
        devices: body.devices !== undefined ? body.devices?.trim() || devicesSummary(platforms) : undefined,
        access: body.access !== undefined ? body.access?.trim() || null : undefined,
        adScenarioId: body.adScenarioId !== undefined ? body.adScenarioId : undefined,
        modifiedByLabel: nowLabel,
      },
      include: { entitlement: true },
    })
    await this.syncPlaybackFromPack(
      t.id,
      { ...row, platforms, entitlement: row.entitlement },
      actorLabel,
    )
    return this.formatPack(row)
  }

  async setPublish(tenantKey: string, id: string, publish: boolean, actorLabel = 'CMS') {
    const t = await this.tenantRow(tenantKey)
    const existing = await this.prisma.productPack.findFirst({
      where: { id, tenantId: t.id },
      include: { entitlement: true },
    })
    if (!existing) throw new NotFoundException('Product pack not found')
    const row = await this.prisma.productPack.update({
      where: { id },
      data: {
        published: publish,
        status: publish ? 'active' : 'inactive',
        modifiedByLabel: `${actorLabel} · ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
      },
      include: { entitlement: true },
    })
    const platforms = normalizePlatforms(row.platforms)
    await this.syncPlaybackFromPack(t.id, { ...row, platforms, entitlement: row.entitlement }, actorLabel)
    return this.formatPack(row)
  }

  async upsertEntitlement(
    tenantKey: string,
    id: string,
    body: {
      allInclusive?: boolean
      partnerNames?: string[]
      vodContentIds?: string[]
      liveChannelIds?: string[]
    },
    actorLabel = 'CMS',
  ) {
    const t = await this.tenantRow(tenantKey)
    const pack = await this.prisma.productPack.findFirst({
      where: { id, tenantId: t.id },
    })
    if (!pack) throw new NotFoundException('Product pack not found')

    const data = {
      allInclusive: Boolean(body.allInclusive),
      partnerNames: Array.isArray(body.partnerNames) ? body.partnerNames.filter((x) => typeof x === 'string') : [],
      vodContentIds: Array.isArray(body.vodContentIds) ? body.vodContentIds.filter((x) => typeof x === 'string') : [],
      liveChannelIds: Array.isArray(body.liveChannelIds)
        ? body.liveChannelIds.filter((x) => typeof x === 'string')
        : [],
    }

    await this.prisma.packContentEntitlement.upsert({
      where: { packId: id },
      create: { packId: id, ...data },
      update: data,
    })

    await this.prisma.productPack.update({
      where: { id },
      data: {
        modifiedByLabel: `${actorLabel} · ${new Date().toISOString().slice(0, 19).replace('T', ' ')}`,
      },
    })

    const full = await this.getOne(tenantKey, id)
    const platforms = normalizePlatforms(full.platforms)
    await this.syncPlaybackFromPack(
      t.id,
      {
        name: full.name,
        price: full.price,
        quality: full.quality,
        devices: full.devices,
        access: full.access,
        status: full.status,
        published: full.published,
        platforms,
        entitlement: full.entitlement,
      },
      actorLabel,
    )
    return full
  }

  async remove(tenantKey: string, id: string) {
    const t = await this.tenantRow(tenantKey)
    const existing = await this.prisma.productPack.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Product pack not found')
    await this.prisma.productPack.delete({ where: { id } })
    await this.prisma.subscriptionPlan.deleteMany({ where: { tenantId: t.id, name: existing.name } })
    await this.prisma.entitlementRule.deleteMany({ where: { tenantId: t.id, plan: existing.name } })
    return { ok: true }
  }
}
