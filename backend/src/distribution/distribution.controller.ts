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
import { assertSensitiveDirectEditBlocked } from '../approvals/sensitive-guard'
import { RequirePermissions } from '../rbac/permissions'
import { PlaybackEvaluationService } from './playback-evaluation.service'

const CreateGeoRuleDto = z.object({
  rule: z.string().min(1),
  match: z.string().min(1),
  action: z.string().min(1),
  vpn: z.string().min(1),
})

const PatchGeoRuleDto = CreateGeoRuleDto.partial()

const CreateDrmPolicyDto = z.object({
  label: z.string().min(1),
  devices: z.string().min(1),
  policy: z.string().min(1),
  status: z.string().min(1).default('On'),
})

const PatchDrmPolicyDto = CreateDrmPolicyDto.partial()

const CreateLiveChannelDto = z.object({
  name: z.string().min(1),
  type: z.string().min(1),
  epgId: z.string().min(1),
  adBreak: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchLiveChannelDto = CreateLiveChannelDto.partial()

const CreateCatchupPolicyDto = z.object({
  region: z.string().min(1),
  window: z.string().min(1),
  dvrHours: z.string().min(1),
  policy: z.string().min(1),
})

const PatchCatchupPolicyDto = CreateCatchupPolicyDto.partial()

@Controller('/api/distribution')
export class DistributionController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly playbackEvaluation: PlaybackEvaluationService,
  ) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('distribution_read')
  @Get('/drm')
  async listDrm(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.drmPolicy.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('distribution_write')
  @Post('/drm')
  async createDrm(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateDrmPolicyDto.parse(body)
    return this.prisma.drmPolicy.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('distribution_write')
  @Patch('/drm/:id')
  async patchDrm(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    assertSensitiveDirectEditBlocked(
      'DRM policy changes',
      'POST /api/approvals with action "distribution.drm.patch", targetType "DrmPolicy", targetId set to this policy id, payload matching PATCH body. Another operator PATCH /api/approvals/:id/approve.',
    )
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.drmPolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('DRM policy not found')
    const dto = PatchDrmPolicyDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.drmPolicy.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_write')
  @Delete('/drm/:id')
  async deleteDrm(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.drmPolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('DRM policy not found')
    await this.prisma.drmPolicy.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('distribution_read')
  @Get('/geo')
  async listGeo(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.geoPolicyRule.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('distribution_write')
  @Post('/geo')
  async createGeo(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = CreateGeoRuleDto.parse(body)
    const t = await this.tenantRow(tenant)
    return this.prisma.geoPolicyRule.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('distribution_write')
  @Patch('/geo/:id')
  async patchGeo(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    assertSensitiveDirectEditBlocked(
      'Geo / VPN policy changes',
      'POST /api/approvals with action "distribution.geo.patch", targetType "GeoPolicyRule", targetId set to this rule id, payload matching PATCH body. Another operator PATCH /api/approvals/:id/approve.',
    )
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.geoPolicyRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Geo rule not found')
    const dto = PatchGeoRuleDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.geoPolicyRule.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_write')
  @Delete('/geo/:id')
  async deleteGeo(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.geoPolicyRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Geo rule not found')
    await this.prisma.geoPolicyRule.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('distribution_read')
  @Get('/live/channels')
  async listChannels(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.liveChannel.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('distribution_write')
  @Post('/live/channels')
  async createLiveChannel(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateLiveChannelDto.parse(body)
    return this.prisma.liveChannel.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('distribution_write')
  @Patch('/live/channels/:id')
  async patchLiveChannel(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.liveChannel.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Live channel not found')
    const dto = PatchLiveChannelDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.liveChannel.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_write')
  @Delete('/live/channels/:id')
  async deleteLiveChannel(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.liveChannel.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Live channel not found')
    await this.prisma.liveChannel.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('distribution_read')
  @Get('/live/epg')
  async listEpg(@Query('tenant') tenant = 'demo', @Query('epgId') epgId?: string) {
    const t = await this.tenantRow(tenant)
    const channel = epgId
      ? await this.prisma.liveChannel.findFirst({ where: { tenantId: t.id, epgId } })
      : null
    return this.prisma.epgProgram.findMany({
      where: {
        tenantId: t.id,
        ...(channel ? { channelId: channel.id } : {}),
      },
      orderBy: { startTime: 'asc' },
      take: 200,
    })
  }

  @RequirePermissions('distribution_read')
  @Get('/catchup')
  async listCatchup(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.catchupPolicy.findMany({ where: { tenantId: t.id }, orderBy: { region: 'asc' } })
  }

  @RequirePermissions('distribution_write')
  @Post('/catchup')
  async createCatchupPolicy(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateCatchupPolicyDto.parse(body)
    return this.prisma.catchupPolicy.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('distribution_write')
  @Patch('/catchup/:id')
  async patchCatchupPolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.catchupPolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Catch-up policy not found')
    const dto = PatchCatchupPolicyDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.catchupPolicy.update({ where: { id }, data: dto })
  }

  @RequirePermissions('distribution_write')
  @Delete('/catchup/:id')
  async deleteCatchupPolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.catchupPolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Catch-up policy not found')
    await this.prisma.catchupPolicy.delete({ where: { id } })
    return { ok: true }
  }

  /** FR-DIST-03 — tenant-scoped policy evaluation (geo, rights, parental, DRM list, CDN selection). */
  @RequirePermissions('distribution_read')
  @Get('/playback-decision/:contentId')
  async playbackDecision(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @Query('country') country = 'IN',
    @Query('vpn') vpn = 'false',
    @Query('deviceType') deviceType?: string,
    @Query('userTier') userTier?: string,
    @Query('plan') plan?: string,
    @Query('parentalUnlocked') parentalUnlocked?: string,
  ) {
    const tier =
      userTier === 'free' || userTier === 'subscriber' ? userTier : undefined
    let parental: boolean | undefined
    if (parentalUnlocked === 'true') parental = true
    else if (parentalUnlocked === 'false') parental = false

    return this.playbackEvaluation.evaluate(tenant, contentId, {
      country: country || 'IN',
      vpn: vpn === 'true' || vpn === '1',
      deviceType: deviceType?.trim() || undefined,
      userTier: tier,
      plan: plan?.trim() || undefined,
      parentalUnlocked: parental,
    })
  }
}

