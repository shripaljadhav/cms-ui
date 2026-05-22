import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common'
import { PipelineJobType } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

/**
 * Rough minute-units per job type for monthly `maxProcessingMinutesMonth` enforcement
 * (until jobs record actual runtime).
 */
const PIPELINE_JOB_MINUTE_WEIGHT: Record<PipelineJobType, number> = {
  ingest: 2,
  transcode: 10,
  package: 5,
  qc: 3,
  live_vod: 8,
}

@Injectable()
export class TenantQuotaService {
  constructor(private readonly prisma: PrismaService) {}

  private async quota(tenantId: string) {
    return this.prisma.tenantQuota.findUnique({ where: { tenantId } })
  }

  private monthStartUtc(): Date {
    const d = new Date()
    d.setUTCDate(1)
    d.setUTCHours(0, 0, 0, 0)
    return d
  }

  private async monthlyPipelineWeightedMinutes(tenantId: string): Promise<number> {
    const jobs = await this.prisma.pipelineJob.findMany({
      where: { tenantId, createdAt: { gte: this.monthStartUtc() } },
      select: { type: true },
    })
    return jobs.reduce((sum, j) => sum + PIPELINE_JOB_MINUTE_WEIGHT[j.type], 0)
  }

  /** Before creating a new title row. */
  async assertCanCreateContent(tenantId: string): Promise<void> {
    const q = await this.quota(tenantId)
    if (q?.maxAssets == null) return
    const n = await this.prisma.content.count({ where: { tenantId } })
    if (n >= q.maxAssets) {
      throw new ForbiddenException(
        `Asset quota reached (${q.maxAssets} titles). Raise the limit under Platform → Tenants or archive titles.`,
      )
    }
  }

  /** When setting or changing catalog region on a title. */
  async assertRegionAllowed(tenantId: string, regionCode: string): Promise<void> {
    const q = await this.quota(tenantId)
    if (!q?.allowedRegionCodes?.length) return
    const norm = regionCode.trim().toUpperCase()
    const allowed = new Set(q.allowedRegionCodes.map((r) => r.trim().toUpperCase()).filter(Boolean))
    if (!allowed.has(norm)) {
      throw new BadRequestException(
        `Region "${regionCode}" is not allowed for this tenant. Allowed: ${[...allowed].join(', ')}.`,
      )
    }
  }

  /** Before enqueueing webhook deliveries (counts each delivery row). */
  async assertWebhookDeliveriesAllowed(tenantId: string, deliveriesToAdd: number): Promise<void> {
    if (deliveriesToAdd <= 0) return
    const q = await this.quota(tenantId)
    if (q?.maxEventsPerDay == null) return
    const start = new Date()
    start.setUTCHours(0, 0, 0, 0)
    const count = await this.prisma.webhookDelivery.count({
      where: { tenantId, createdAt: { gte: start } },
    })
    if (count + deliveriesToAdd > q.maxEventsPerDay) {
      throw new ForbiddenException(
        `Daily webhook delivery quota would be exceeded (${count + deliveriesToAdd} / ${q.maxEventsPerDay}).`,
      )
    }
  }

  /** Before creating one pipeline job. */
  async assertPipelineJobAllowed(tenantId: string, type: PipelineJobType): Promise<void> {
    const q = await this.quota(tenantId)
    if (q?.maxProcessingMinutesMonth == null) return
    const add = PIPELINE_JOB_MINUTE_WEIGHT[type]
    const used = await this.monthlyPipelineWeightedMinutes(tenantId)
    if (used + add > q.maxProcessingMinutesMonth) {
      throw new ForbiddenException(
        `Monthly processing quota would be exceeded (estimated ${used + add} / ${q.maxProcessingMinutesMonth} minute-units). Raise the quota or wait until next month.`,
      )
    }
  }

  /** Before creating several jobs in one transaction (e.g. upload fan-out). */
  async assertPipelineJobsBatchAllowed(tenantId: string, types: PipelineJobType[]): Promise<void> {
    const q = await this.quota(tenantId)
    if (q?.maxProcessingMinutesMonth == null) return
    const add = types.reduce((s, t) => s + PIPELINE_JOB_MINUTE_WEIGHT[t], 0)
    const used = await this.monthlyPipelineWeightedMinutes(tenantId)
    if (used + add > q.maxProcessingMinutesMonth) {
      throw new ForbiddenException(
        `Monthly processing quota would be exceeded (estimated ${used + add} / ${q.maxProcessingMinutesMonth} minute-units).`,
      )
    }
  }
}
