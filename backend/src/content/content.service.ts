import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { ContentClassificationTier, Prisma } from '@prisma/client'
import { TenantQuotaService } from '../platform/tenant-quota.service'
import { PrismaService } from '../prisma/prisma.service'
import {
  collectIndiaClassificationViolation,
  collectPublishReadinessViolations,
  isIndiaCatalogRegion,
  isPublishIntent,
} from './publish-gate'
import { collectCreativeIdsFromBindings } from '../ads/ad-break-plan'

@Injectable()
export class ContentService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantQuota: TenantQuotaService,
  ) {}

  private async enrichPlanWithCustomPlayback(
    plan: import('../ads/ad-break-plan').AdBreakPlan,
    tenantId: string,
  ) {
    const ids = [...new Set(plan.cues.map((c) => c.customCreativeId).filter(Boolean) as string[])]
    if (ids.length === 0) return plan
    const rows = await this.prisma.adCreative.findMany({ where: { tenantId, id: { in: ids } } })
    const { getPresignedGetUrl } = await import('../storage/s3-presign')
    const urlById = new Map<string, string>()
    for (const r of rows) {
      urlById.set(r.id, await getPresignedGetUrl(r.objectKey))
    }
    return {
      ...plan,
      cues: plan.cues.map((cue) => ({
        ...cue,
        customPlaybackUrl: cue.customCreativeId ? urlById.get(cue.customCreativeId) ?? null : null,
      })),
    }
  }

  async list(params: {
    tenantKey: string
    q?: string
    status?: string
    type?: string
    region?: string
    /** Quick segment chips (Content Library) — must match UI segment names. */
    segment?: string
    limit?: number
    /** When true, each row includes `thumbnailPreviewUrl` (presigned) when poster/thumbnail keys exist. */
    presignThumbnails?: boolean
  }) {
    const limit = Math.min(Math.max(params.limit ?? 100, 1), 500)
    const q = params.q?.trim()
    const seg = params.segment?.trim()

    const segmentWhere: Prisma.ContentWhereInput = (() => {
      if (!seg || seg === 'All') return {}
      if (seg === 'Premium') return { type: { contains: 'Premium', mode: 'insensitive' } }
      if (seg === 'UGC') return { type: { contains: 'UGC', mode: 'insensitive' } }
      if (seg === 'Short-form') return { type: { contains: 'Short-form', mode: 'insensitive' } }
      if (seg === 'Needs Review') {
        return { status: { in: ['Draft', 'Processing', 'Failed'] } }
      }
      if (seg === 'Live') return { status: 'Active' }
      return {}
    })()

    const rows = await this.prisma.content.findMany({
      where: {
        tenant: { key: params.tenantKey },
        ...(params.status ? { status: params.status } : {}),
        ...(params.type ? { type: params.type } : {}),
        ...(params.region ? { region: params.region } : {}),
        ...segmentWhere,
        ...(q
          ? {
              OR: [
                { id: { contains: q, mode: 'insensitive' } },
                { title: { contains: q, mode: 'insensitive' } },
                { genre: { contains: q, mode: 'insensitive' } },
                { type: { contains: q, mode: 'insensitive' } },
                { region: { contains: q, mode: 'insensitive' } },
              ],
            }
          : {}),
      },
      orderBy: { updatedAt: 'desc' },
      take: limit,
    })

    if (!params.presignThumbnails) return rows

    const { getPresignedGetUrl } = await import('../storage/s3-presign')
    return Promise.all(
      rows.map(async (r) => {
        const key = r.thumbnailKey || r.posterKey
        if (!key) return { ...r, thumbnailPreviewUrl: null as string | null }
        try {
          const thumbnailPreviewUrl = await getPresignedGetUrl(key)
          return { ...r, thumbnailPreviewUrl }
        } catch {
          return { ...r, thumbnailPreviewUrl: null as string | null }
        }
      }),
    )
  }

  async getAssetPresignedUrl(params: {
    tenantKey: string
    id: string
    kind: 'poster' | 'banner' | 'thumbnail' | 'source'
  }) {
    const row = await this.prisma.content.findFirst({
      where: { tenant: { key: params.tenantKey }, id: params.id },
    })
    if (!row) return null

    const key =
      params.kind === 'poster'
        ? row.posterKey
        : params.kind === 'banner'
          ? row.bannerKey
          : params.kind === 'thumbnail'
            ? row.thumbnailKey
            : row.sourceObjectKey

    if (!key) {
      return { url: null as string | null, kind: params.kind, expiresIn: 3600 }
    }

    const { getPresignedGetUrl } = await import('../storage/s3-presign')
    const url = await getPresignedGetUrl(key)
    return { url, kind: params.kind, expiresIn: 3600 }
  }

  getById(params: { tenantKey: string; id: string }) {
    return this.prisma.content.findFirst({
      where: { tenant: { key: params.tenantKey }, id: params.id },
      include: {
        seasons: { orderBy: { seasonNo: 'asc' } },
        episodes: { orderBy: { createdAt: 'asc' } },
        classification: true,
        adScenario: true,
        cdnOverrideProvider: { select: { id: true, name: true, status: true } },
        tenant: { select: { name: true, key: true } },
      },
    })
  }

  /** Live-computed plan for apps / SSAI edges — does not require a prior package job. */
  async getAdPlaybackPolicy(params: { tenantKey: string; id: string }) {
    const row = await this.prisma.content.findFirst({
      where: { tenant: { key: params.tenantKey }, id: params.id },
      include: { adScenario: true },
    })
    if (!row) return null
    const { loadAdPolicyContext } = await import('../ads/ad-policy-context')
    const ctx = await loadAdPolicyContext(this.prisma, row.tenantId)
    const planRaw = await this.buildAdBreakPlanForRow(row)
    const plan = await this.enrichPlanWithCustomPlayback(planRaw, row.tenantId)
    return {
      contentId: row.id,
      title: row.title,
      adControls: row.adControls,
      adCustomBindings: row.adCustomBindings,
      adScenario: row.adScenario,
      ssaiConfig: ctx.primarySsai,
      plan,
      storedAdBreakPlan: row.adBreakPlan,
    }
  }

  private async buildAdBreakPlanForRow(row: {
    id: string
    tenantId: string
    genre: string | null
    adControls: unknown
    adCustomBindings?: unknown
    adScenario: { id: string; title: string; vastEndpointTemplate: string | null } | null
    processing: unknown
  }) {
    const { loadAdPolicyContext } = await import('../ads/ad-policy-context')
    const { buildAdBreakPlan, extractDurationSec } = await import('../ads/ad-break-plan')
    const ctx = await loadAdPolicyContext(this.prisma, row.tenantId)
    const durationSec = extractDurationSec(row.processing)
    return buildAdBreakPlan({
      contentId: row.id,
      genre: row.genre,
      adControls: row.adControls,
      adCustomBindings: row.adCustomBindings,
      adScenario: row.adScenario,
      ssaiConfig: ctx.primarySsai,
      durationSec,
      adsEnabled: ctx.adsEnabled,
      genreBlacklist: ctx.genreBlacklist,
      genreBlacklistEnforced: ctx.genreBlacklistEnforced,
      policyDefaults: ctx.defaultAdControls,
      targetingKeys: ctx.targetingKeys,
      vastVersion: ctx.vastVersion,
    })
  }

  async tryRefreshAdBreakPlan(tenantKey: string, contentId: string) {
    const row = await this.prisma.content.findFirst({
      where: { tenant: { key: tenantKey }, id: contentId },
      include: { adScenario: true },
    })
    if (!row) return
    const plan = await this.buildAdBreakPlanForRow(row)
    await this.prisma.content.update({
      where: { id: row.id },
      data: { adBreakPlan: plan as object },
    })
  }

  async updateById(params: {
    tenantKey: string
    id: string
    patch: Partial<{
      title: string
      description: string
      type: string
      status: string
      region: string
      language: string
      genre: string
      monetization: string
      accessType: string | null
      tvodRentalPrice: string | null
      tvodPurchasePrice: string | null
      releaseDate: string | null
      tags: string[]
      publishingStatus: string
      visibility: string
      ageRating: string
      adControls: unknown
      adScenarioId: string | null
      adCustomBindings: unknown | null
      cdnOverrideProviderId: string | null
    }>
  }) {
    const existing = await this.prisma.content.findFirst({
      where: { tenant: { key: params.tenantKey }, id: params.id },
      include: { tenant: true, classification: true },
    })
    if (!existing) return null

    if (params.patch.cdnOverrideProviderId !== undefined) {
      const v = params.patch.cdnOverrideProviderId
      if (v !== null && v !== '') {
        const prov = await this.prisma.cDNProvider.findFirst({
          where: { id: v, tenantId: existing.tenantId },
        })
        if (!prov) throw new BadRequestException('CDN provider not found for this tenant')
      }
    }

    if (params.patch.adCustomBindings !== undefined && params.patch.adCustomBindings !== null) {
      const ids = collectCreativeIdsFromBindings(params.patch.adCustomBindings)
      if (ids.length) {
        const n = await this.prisma.adCreative.count({
          where: { tenantId: existing.tenantId, id: { in: ids } },
        })
        if (n !== ids.length) {
          throw new BadRequestException('One or more custom ad creatives are invalid for this tenant')
        }
      }
    }

    let resolvedAdScenarioId: string | null | undefined = undefined
    if (params.patch.adScenarioId !== undefined) {
      if (params.patch.adScenarioId === null || params.patch.adScenarioId === '') {
        resolvedAdScenarioId = null
      } else {
        const scenario = await this.prisma.adScenario.findFirst({
          where: { id: params.patch.adScenarioId, tenantId: existing.tenantId },
        })
        if (!scenario) {
          throw new BadRequestException('Ad scenario not found for this tenant')
        }
        resolvedAdScenarioId = scenario.id
      }
    }

    const alreadyPublished = isPublishIntent(existing.publishingStatus ?? '')
    const requestingPublish = isPublishIntent(params.patch.publishingStatus)
    if (requestingPublish && !alreadyPublished) {
      const effective = {
        title: params.patch.title ?? existing.title,
        language: params.patch.language ?? existing.language,
        genre: params.patch.genre ?? existing.genre,
        ageRating: params.patch.ageRating ?? existing.ageRating,
        region: params.patch.region ?? existing.region,
      }
      await this.tenantQuota.assertRegionAllowed(existing.tenantId, effective.region)
      const readiness = collectPublishReadinessViolations(effective)
      const india = collectIndiaClassificationViolation(effective, Boolean(existing.classification))
      const blockers = [...readiness, ...(india ? [india] : [])]
      if (blockers.length) {
        throw new BadRequestException(`Cannot publish: ${blockers.join('; ')}`)
      }
    }

    if (params.patch.region !== undefined) {
      const nextRegion = params.patch.region.trim() ? params.patch.region : existing.region
      await this.tenantQuota.assertRegionAllowed(existing.tenantId, nextRegion)
    }

    await this.prisma.content.update({
      where: { id: existing.id },
      data: {
        title: params.patch.title ?? undefined,
        description: params.patch.description ?? undefined,
        type: params.patch.type ?? undefined,
        status: params.patch.status ?? undefined,
        region: params.patch.region ?? undefined,
        language: params.patch.language ?? undefined,
        genre: params.patch.genre ?? undefined,
        monetization: params.patch.monetization ?? undefined,
        accessType:
          params.patch.accessType === undefined
            ? undefined
            : params.patch.accessType === null || params.patch.accessType === ''
              ? null
              : params.patch.accessType,
        tvodRentalPrice:
          params.patch.tvodRentalPrice === undefined
            ? undefined
            : params.patch.tvodRentalPrice === null || params.patch.tvodRentalPrice === ''
              ? null
              : params.patch.tvodRentalPrice,
        tvodPurchasePrice:
          params.patch.tvodPurchasePrice === undefined
            ? undefined
            : params.patch.tvodPurchasePrice === null || params.patch.tvodPurchasePrice === ''
              ? null
              : params.patch.tvodPurchasePrice,
        releaseDate:
          params.patch.releaseDate === undefined
            ? undefined
            : params.patch.releaseDate === null || params.patch.releaseDate === ''
              ? null
              : params.patch.releaseDate,
        tags: params.patch.tags ?? undefined,
        publishingStatus: params.patch.publishingStatus ?? undefined,
        visibility: params.patch.visibility ?? undefined,
        ageRating: params.patch.ageRating ?? undefined,
        adControls: params.patch.adControls ?? undefined,
        ...(resolvedAdScenarioId !== undefined
          ? resolvedAdScenarioId === null
            ? { adScenario: { disconnect: true } }
            : { adScenario: { connect: { id: resolvedAdScenarioId } } }
          : {}),
        ...(params.patch.adCustomBindings !== undefined
          ? {
              adCustomBindings:
                params.patch.adCustomBindings === null
                  ? Prisma.DbNull
                  : (params.patch.adCustomBindings as Prisma.InputJsonValue),
            }
          : {}),
        ...(params.patch.cdnOverrideProviderId !== undefined
          ? params.patch.cdnOverrideProviderId === null || params.patch.cdnOverrideProviderId === ''
            ? { cdnOverrideProvider: { disconnect: true } }
            : { cdnOverrideProvider: { connect: { id: params.patch.cdnOverrideProviderId } } }
          : {}),
        updatedAtLabel: 'just now',
      },
    })

    try {
      await this.tryRefreshAdBreakPlan(params.tenantKey, params.id)
    } catch (err) {
      console.error('tryRefreshAdBreakPlan failed', err)
    }

    return this.getById({ tenantKey: params.tenantKey, id: params.id })
  }

  async upsertClassification(
    tenantKey: string,
    contentId: string,
    body: { tier: ContentClassificationTier; rationale?: string },
    assignedBy: string,
  ) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    const row = await this.prisma.content.findFirst({
      where: { tenantId: t.id, id: contentId },
      include: { classification: true },
    })
    if (!row) throw new NotFoundException('Content not found')
    if (!isIndiaCatalogRegion(row.region)) {
      throw new BadRequestException('Classification is only required for India-catalog regions on this stack')
    }
    return this.prisma.contentClassification.upsert({
      where: { contentId: row.id },
      create: {
        tenantId: t.id,
        contentId: row.id,
        tier: body.tier,
        rationale: body.rationale,
        assignedBy,
      },
      update: {
        tier: body.tier,
        rationale: body.rationale ?? undefined,
        assignedBy,
      },
    })
  }

  async create(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    await this.tenantQuota.assertCanCreateContent(t.id)
    const region = data.region ?? 'IN'
    await this.tenantQuota.assertRegionAllowed(t.id, region)
    const { createId } = await import('@paralleldrive/cuid2')
    const monetization = data.monetization ?? 'SVOD'
    const isAvod = monetization === 'AVOD' || monetization === 'Hybrid'
    let avodExtras: Record<string, unknown> = {}
    if (isAvod) {
      const { loadAdPolicyContext } = await import('../ads/ad-policy-context')
      const ctx = await loadAdPolicyContext(this.prisma, t.id)
      if (ctx.adsEnabled) {
        avodExtras = {
          adControls: ctx.defaultAdControls as object,
          ...(ctx.defaultScenarioId
            ? { adScenario: { connect: { id: ctx.defaultScenarioId } } }
            : {}),
        }
      }
    }
    return this.prisma.content.create({
      data: {
        id: createId(),
        tenantId: t.id,
        title: data.title ?? 'Untitled',
        type: data.type ?? 'Movie',
        genre: data.genre ?? 'General',
        status: data.status ?? 'Draft',
        region,
        monetization,
        accessType: data.accessType ?? null,
        tvodRentalPrice: data.tvodRentalPrice ?? null,
        tvodPurchasePrice: data.tvodPurchasePrice ?? null,
        language: data.language,
        description: data.description,
        releaseDate: data.releaseDate,
        tags: data.tags ?? [],
        publishingStatus: 'draft',
        visibility: 'private',
        activity: [],
        ...avodExtras,
      },
    })
  }

  async bulkUpdateStatus(tenantKey: string, ids: string[], publishingStatus: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    if (isPublishIntent(publishingStatus) && ids.length > 0) {
      const rows = await this.prisma.content.findMany({
        where: { tenantId: t.id, id: { in: ids } },
        include: { classification: true },
      })
      for (const row of rows) {
        if (isPublishIntent(row.publishingStatus ?? '')) continue
        const readiness = collectPublishReadinessViolations({
          title: row.title,
          language: row.language,
          genre: row.genre,
          ageRating: row.ageRating,
          region: row.region,
        })
        const india = collectIndiaClassificationViolation(row, Boolean(row.classification))
        const blockers = [...readiness, ...(india ? [india] : [])]
        if (blockers.length) {
          throw new BadRequestException(
            `Cannot publish ${row.id}: ${blockers.join('; ')}`,
          )
        }
      }
    }
    const result = await this.prisma.content.updateMany({
      where: { tenantId: t.id, id: { in: ids } },
      data: { publishingStatus },
    })
    return { updated: result.count }
  }

  async listSeasons(tenantKey: string, contentId: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.season.findMany({
      where: { tenantId: t.id, contentId },
      orderBy: { seasonNo: 'asc' },
      include: { episodes: { orderBy: { episodeNo: 'asc' } } },
    })
  }

  async createSeason(tenantKey: string, contentId: string, data: { name: string; seasonNo: number }) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.season.create({ data: { tenantId: t.id, contentId, ...data, status: 'draft' } })
  }

  async updateSeason(tenantKey: string, seasonId: string, patch: any) {
    return this.prisma.season.update({ where: { id: seasonId }, data: patch })
  }

  async deleteSeason(tenantKey: string, seasonId: string) {
    await this.prisma.season.delete({ where: { id: seasonId } })
    return { ok: true }
  }

  async createEpisode(tenantKey: string, contentId: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    const { createId } = await import('@paralleldrive/cuid2')
    return this.prisma.episode.create({
      data: {
        id: createId(),
        tenantId: t.id,
        contentId,
        episodeNo: data.episodeNo ?? '1',
        title: data.title ?? 'Episode',
        duration: data.duration ?? '00:00',
        status: 'draft',
        seasonId: data.seasonId,
        releaseDate: data.releaseDate,
      },
    })
  }

  async updateEpisode(tenantKey: string, episodeId: string, patch: any) {
    return this.prisma.episode.update({ where: { id: episodeId }, data: patch })
  }
}

