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
import { LiveEventStatus } from '@prisma/client'
import { z } from 'zod'
import { TenantQuotaService } from '../platform/tenant-quota.service'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

const VodConversionBody = z.object({
  contentId: z.string().min(1),
})

const CreateLiveEventDto = z.object({
  title: z.string().min(1),
  scheduledStart: z.string().min(4),
  cdnOverride: z.string().optional().nullable(),
  outputs: z.any().optional(),
  metadata: z.any().optional(),
})

const DEFAULT_CHECKLIST = [
  { label: 'Source / slate assets verified', required: true },
  { label: 'Metadata ingested to catalog', required: true },
  { label: 'Partner notifications sent', required: false },
  { label: 'Blackout / geo rules reviewed', required: true },
  { label: 'DRM / playback smoke test', required: true },
]

@Controller('/api/distribution/live-events')
export class LiveEventsController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantQuota: TenantQuotaService,
  ) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('distribution_read')
  @Get()
  async list(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.liveEvent.findMany({
      where: { tenantId: t.id },
      orderBy: { scheduledStart: 'asc' },
      include: { checklist: true, incidents: { orderBy: { createdAt: 'desc' }, take: 20 } },
    })
  }

  @RequirePermissions('distribution_write')
  @Post()
  async create(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateLiveEventDto.parse(body)
    const ev = await this.prisma.liveEvent.create({
      data: {
        tenantId: t.id,
        title: dto.title,
        scheduledStart: new Date(dto.scheduledStart),
        cdnOverride: dto.cdnOverride ?? undefined,
        outputs: dto.outputs ?? undefined,
        metadata: dto.metadata ?? undefined,
        status: LiveEventStatus.planned,
        checklist: {
          create: DEFAULT_CHECKLIST.map((c) => ({
            label: c.label,
            required: c.required,
          })),
        },
      },
      include: { checklist: true },
    })
    return ev
  }

  @RequirePermissions('distribution_read')
  @Get(':id/metrics')
  async metrics(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const ev = await this.prisma.liveEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!ev) throw new NotFoundException('Live event not found')

    const [prior, sampleCount, lastSample] = await Promise.all([
      this.prisma.liveEventMetricsSample.aggregate({
        where: { liveEventId: id },
        _max: { concurrentViewers: true, peakConcurrency: true },
      }),
      this.prisma.liveEventMetricsSample.count({ where: { liveEventId: id } }),
      this.prisma.liveEventMetricsSample.findFirst({
        where: { liveEventId: id },
        orderBy: { sampledAt: 'desc' },
      }),
    ])

    if (ev.status !== LiveEventStatus.live) {
      return {
        state: ev.status,
        concurrentViewers: lastSample?.concurrentViewers ?? 0,
        peakConcurrency: prior._max.peakConcurrency ?? lastSample?.peakConcurrency ?? 0,
        cdnEgressMbps: lastSample?.cdnEgressMbps ?? 0,
        errorRate: lastSample?.errorRate ?? 0,
        sampledAt: lastSample?.sampledAt.toISOString() ?? null,
        sampleCount,
      }
    }

    const now = new Date()
    const seed = (id.charCodeAt(0) + id.length + Math.floor(now.getTime() / 60_000)) % 10_000
    const concurrentViewers = 900 + (seed % 1200)
    const prevPeak = prior._max.peakConcurrency ?? prior._max.concurrentViewers ?? 0
    const peakConcurrency = Math.max(concurrentViewers, prevPeak, 1500 + (seed % 900))
    const cdnEgressMbps = 620 + (seed % 280)
    const errorRate = 0.0008 + (seed % 12) * 0.0001

    await this.prisma.liveEventMetricsSample.create({
      data: {
        liveEventId: id,
        concurrentViewers,
        peakConcurrency,
        cdnEgressMbps,
        errorRate,
        sampledAt: now,
      },
    })

    return {
      state: ev.status,
      concurrentViewers,
      peakConcurrency,
      cdnEgressMbps,
      errorRate,
      sampledAt: now.toISOString(),
      sampleCount: sampleCount + 1,
    }
  }

  @RequirePermissions('distribution_read')
  @Get(':id')
  async getOne(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const ev = await this.prisma.liveEvent.findFirst({
      where: { id, tenantId: t.id },
      include: { checklist: { orderBy: { createdAt: 'asc' } }, incidents: { orderBy: { createdAt: 'desc' } } },
    })
    if (!ev) throw new NotFoundException('Live event not found')
    return ev
  }

  @RequirePermissions('distribution_write')
  @Patch(':id/checklist/:itemId')
  async patchChecklistItem(
    @Param('id') eventId: string,
    @Param('itemId') itemId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { completed: boolean; completedBy?: string },
  ) {
    const t = await this.tenantRow(tenant)
    const item = await this.prisma.liveEventChecklistItem.findFirst({
      where: { id: itemId, liveEventId: eventId },
      include: { liveEvent: true },
    })
    if (!item || item.liveEvent.tenantId !== t.id) throw new NotFoundException('Checklist item not found')
    return this.prisma.liveEventChecklistItem.update({
      where: { id: itemId },
      data: {
        completed: body.completed,
        completedBy: body.completed ? body.completedBy ?? 'operator' : null,
        completedAt: body.completed ? new Date() : null,
      },
    })
  }

  @RequirePermissions('distribution_write')
  @Patch(':id')
  async patch(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { title?: string; scheduledStart?: string; cdnOverride?: string | null; outputs?: unknown; metadata?: unknown },
  ) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.liveEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Live event not found')
    if (existing.status !== LiveEventStatus.planned && existing.status !== LiveEventStatus.cancelled) {
      throw new BadRequestException('Only planned events can be edited')
    }
    const data: Record<string, unknown> = {}
    if (body.title) data.title = body.title
    if (body.scheduledStart) data.scheduledStart = new Date(body.scheduledStart)
    if (body.cdnOverride !== undefined) data.cdnOverride = body.cdnOverride
    if (body.outputs !== undefined) data.outputs = body.outputs
    if (body.metadata !== undefined) data.metadata = body.metadata
    return this.prisma.liveEvent.update({ where: { id }, data })
  }

  @RequirePermissions('distribution_write')
  @Delete(':id')
  async delete(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.liveEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Live event not found')
    if (existing.status !== LiveEventStatus.planned) {
      throw new BadRequestException('Only planned events can be deleted')
    }
    await this.prisma.liveEvent.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('distribution_write')
  @Post(':id/transitions')
  async transition(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { transition: string },
  ) {
    const t = await this.tenantRow(tenant)
    const ev = await this.prisma.liveEvent.findFirst({
      where: { id, tenantId: t.id },
      include: { checklist: true },
    })
    if (!ev) throw new NotFoundException('Live event not found')

    const tr = body.transition
    const next = ((): LiveEventStatus | null => {
      switch (tr) {
        case 'startPreShow':
          if (ev.status !== LiveEventStatus.planned) return null
          return LiveEventStatus.pre_show
        case 'goLive':
          if (ev.status !== LiveEventStatus.pre_show) return null
          {
            const requiredIncomplete = ev.checklist.filter((c) => c.required && !c.completed)
            if (requiredIncomplete.length > 0) {
              throw new BadRequestException('Complete required checklist items before go-live')
            }
          }
          return LiveEventStatus.live
        case 'endEvent':
          return ev.status === LiveEventStatus.live ? LiveEventStatus.post_show : null
        case 'archiveComplete':
          return ev.status === LiveEventStatus.post_show ? LiveEventStatus.archived : null
        case 'cancel':
          return LiveEventStatus.cancelled
        default:
          return null
      }
    })()

    if (!next) throw new BadRequestException('Invalid transition for current state')

    return this.prisma.liveEvent.update({
      where: { id },
      data: { status: next },
      include: { checklist: true },
    })
  }

  @RequirePermissions('distribution_write')
  @Post(':id/incidents')
  async addIncident(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { description: string; loggedBy: string },
  ) {
    const t = await this.tenantRow(tenant)
    const ev = await this.prisma.liveEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!ev) throw new NotFoundException('Live event not found')
    if (ev.status !== LiveEventStatus.live) {
      throw new BadRequestException('Incidents can only be logged during Live state')
    }
    return this.prisma.liveEventIncident.create({
      data: {
        liveEventId: id,
        description: body.description,
        loggedBy: body.loggedBy,
      },
    })
  }

  @RequirePermissions('distribution_write')
  @Post(':id/vod-conversion')
  async vodConversion(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: unknown,
  ) {
    const t = await this.tenantRow(tenant)
    const ev = await this.prisma.liveEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!ev) throw new NotFoundException('Live event not found')
    if (ev.status !== LiveEventStatus.post_show && ev.status !== LiveEventStatus.archived) {
      throw new BadRequestException('VOD conversion available after event ends')
    }
    const dto = VodConversionBody.parse(body ?? {})
    const content = await this.prisma.content.findFirst({
      where: { id: dto.contentId, tenantId: t.id },
    })
    if (!content) throw new NotFoundException('Content not found')

    await this.tenantQuota.assertPipelineJobAllowed(t.id, 'live_vod')

    const job = await this.prisma.pipelineJob.create({
      data: {
        tenantId: t.id,
        contentId: content.id,
        liveEventId: ev.id,
        type: 'live_vod',
        status: 'queued',
        progress: 0,
        inputUri: `live-archive:${ev.id}`,
        logs: [`Queued live-to-VOD for event "${ev.title}" (${ev.id})`],
      },
    })

    return {
      status: 'queued',
      jobId: job.id,
      message: 'Pipeline job created — packages live recording into the selected VOD title.',
      job,
    }
  }
}
