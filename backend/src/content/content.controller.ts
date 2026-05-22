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
  Put,
  Query,
  Req,
} from '@nestjs/common'
import { ContentClassificationTier } from '@prisma/client'
import { ContentService } from './content.service'
import type { Request } from 'express'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/content')
export class ContentController {
  constructor(
    private readonly content: ContentService,
    private readonly prisma: PrismaService,
  ) {}

  @RequirePermissions('content_read')
  @Get()
  async list(
    @Query('tenant') tenant = 'demo',
    @Query('q') q?: string,
    @Query('status') status?: string,
    @Query('type') type?: string,
    @Query('region') region?: string,
    @Query('segment') segment?: string,
    @Query('limit') limit?: string,
    @Query('presignThumbnails') presignThumbnails?: string,
  ) {
    return this.content.list({
      tenantKey: tenant,
      q,
      status,
      type,
      region,
      segment,
      limit: limit ? Number(limit) : undefined,
      presignThumbnails: presignThumbnails === '1' || presignThumbnails === 'true',
    })
  }

  @RequirePermissions('content_read')
  @Get(':id/asset-url')
  async getAssetUrl(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Query('kind') kind?: string,
  ) {
    const allowed = new Set(['poster', 'banner', 'thumbnail', 'source'])
    if (!kind || !allowed.has(kind)) {
      throw new BadRequestException('Query "kind" must be one of: poster, banner, thumbnail, source')
    }
    const res = await this.content.getAssetPresignedUrl({
      tenantKey: tenant,
      id,
      kind: kind as 'poster' | 'banner' | 'thumbnail' | 'source',
    })
    if (!res) {
      throw new NotFoundException('Content not found')
    }
    return res
  }

  @RequirePermissions('content_read')
  @Get(':id/ad-playback-policy')
  async getAdPlaybackPolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const item = await this.content.getAdPlaybackPolicy({ tenantKey: tenant, id })
    if (!item) {
      throw new NotFoundException('Content not found')
    }
    return item
  }

  @RequirePermissions('content_read')
  @Get(':id')
  async getById(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const item = await this.content.getById({ tenantKey: tenant, id })
    if (!item) {
      throw new NotFoundException('Content not found')
    }
    return item
  }

  @RequirePermissions('content_write')
  @Patch(':id')
  async patchById(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: any,
    @Req() req: Request,
  ) {
    const updated = await this.content.updateById({
      tenantKey: tenant,
      id,
      patch: {
        title: typeof body?.title === 'string' ? body.title : undefined,
        description: typeof body?.description === 'string' ? body.description : undefined,
        type: typeof body?.type === 'string' ? body.type : undefined,
        status: typeof body?.status === 'string' ? body.status : undefined,
        region: typeof body?.region === 'string' ? body.region : undefined,
        language: typeof body?.language === 'string' ? body.language : undefined,
        genre: typeof body?.genre === 'string' ? body.genre : undefined,
        monetization: typeof body?.monetization === 'string' ? body.monetization : undefined,
        accessType:
          body?.accessType === null
            ? null
            : typeof body?.accessType === 'string'
              ? body.accessType
              : undefined,
        tvodRentalPrice:
          body?.tvodRentalPrice === null
            ? null
            : typeof body?.tvodRentalPrice === 'string'
              ? body.tvodRentalPrice
              : undefined,
        tvodPurchasePrice:
          body?.tvodPurchasePrice === null
            ? null
            : typeof body?.tvodPurchasePrice === 'string'
              ? body.tvodPurchasePrice
              : undefined,
        releaseDate:
          body?.releaseDate === null
            ? null
            : typeof body?.releaseDate === 'string'
              ? body.releaseDate
              : undefined,
        tags: Array.isArray(body?.tags) ? body.tags.filter((t: any) => typeof t === 'string') : undefined,
        publishingStatus: typeof body?.publishingStatus === 'string' ? body.publishingStatus : undefined,
        visibility: typeof body?.visibility === 'string' ? body.visibility : undefined,
        ageRating: typeof body?.ageRating === 'string' ? body.ageRating : undefined,
        adControls: body?.adControls,
        adScenarioId:
          body?.adScenarioId === null
            ? null
            : typeof body?.adScenarioId === 'string'
              ? body.adScenarioId
              : undefined,
        adCustomBindings:
          body?.adCustomBindings === null
            ? null
            : body?.adCustomBindings !== undefined
              ? body.adCustomBindings
              : undefined,
        cdnOverrideProviderId:
          body?.cdnOverrideProviderId === null
            ? null
            : typeof body?.cdnOverrideProviderId === 'string'
              ? body.cdnOverrideProviderId
              : undefined,
      },
    })

    if (!updated) {
      throw new NotFoundException('Content not found')
    }

    // Audit is handled by AuditInterceptor globally.

    return updated
  }

  @RequirePermissions('content_write')
  @Post()
  async create(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.content.create(tenant, body)
  }

  @RequirePermissions('content_write')
  @Put(':id/classification')
  async putClassification(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { tier?: string; rationale?: string },
    @Req() req: Request,
  ) {
    const allowed = new Set<string>(Object.values(ContentClassificationTier))
    const tier = body?.tier as ContentClassificationTier
    if (!tier || !allowed.has(tier)) {
      throw new BadRequestException(
        `Invalid tier; use one of: ${[...allowed].join(', ')}`,
      )
    }
    const user = req.user as { email?: string; userId?: string } | undefined
    const assignedBy = user?.email ?? user?.userId ?? 'unknown'
    return this.content.upsertClassification(tenant, id, { tier, rationale: body?.rationale }, assignedBy)
  }

  @RequirePermissions('content_write')
  @Post('bulk/status')
  async bulkStatus(@Query('tenant') tenant = 'demo', @Body() body: any) {
    const ids = Array.isArray(body?.ids) ? body.ids : []
    return this.content.bulkUpdateStatus(tenant, ids, body?.status ?? 'draft')
  }

  @RequirePermissions('content_read')
  @Get(':id/seasons')
  async listSeasons(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.content.listSeasons(tenant, id)
  }

  @RequirePermissions('content_write')
  @Post(':id/seasons')
  async createSeason(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.content.createSeason(tenant, id, { name: body?.name ?? 'Season 1', seasonNo: body?.seasonNo ?? 1 })
  }

  @RequirePermissions('content_write')
  @Patch(':contentId/seasons/:seasonId')
  async updateSeason(@Param('contentId') cId: string, @Param('seasonId') sId: string, @Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.content.updateSeason(tenant, sId, body)
  }

  @RequirePermissions('content_write')
  @Delete(':contentId/seasons/:seasonId')
  async deleteSeason(@Param('contentId') cId: string, @Param('seasonId') sId: string, @Query('tenant') tenant = 'demo') {
    return this.content.deleteSeason(tenant, sId)
  }

  @RequirePermissions('content_write')
  @Post(':id/episodes')
  async createEpisode(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.content.createEpisode(tenant, id, body)
  }

  @RequirePermissions('content_write')
  @Patch(':contentId/episodes/:episodeId')
  async updateEpisode(
    @Param('contentId') cId: string,
    @Param('episodeId') eId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: any,
  ) {
    return this.content.updateEpisode(tenant, eId, body)
  }
}

