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

const CalendarEventDto = z.object({
  title: z.string().min(1),
  eventType: z.string().min(1),
  /** ISO-8601 or datetime-local value parseable by `Date` */
  scheduledAt: z.string().min(4),
  contentId: z.string().optional().nullable(),
  region: z.string().optional().nullable(),
  status: z.string().optional(),
  metadata: z.any().optional(),
})

const WindowingChainDto = z.object({
  name: z.string().min(1),
  steps: z.array(z.any()),
  contentType: z.string().optional(),
  status: z.string().optional(),
})

const TagCreateDto = z.object({
  name: z.string().min(1),
  category: z.string().optional(),
  curated: z.boolean().optional(),
})

const TagPatchDto = z.object({
  name: z.string().min(1).optional(),
  category: z.string().optional(),
  curated: z.boolean().optional(),
})

const LocaleVariantRequestDto = z.object({
  contentId: z.string().min(1),
  locale: z.string().min(2).max(32),
})

@Controller('/api/catalog')
export class CatalogController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('content_read')
  @Get('calendar')
  async listCalendar(
    @Query('tenant') tenant = 'demo',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('region') region?: string,
  ) {
    const t = await this.tenantRow(tenant)
    const where: Record<string, unknown> = { tenantId: t.id }
    if (from || to) {
      const range: { gte?: Date; lte?: Date } = {}
      if (from) range.gte = new Date(from)
      if (to) range.lte = new Date(to)
      where.scheduledAt = range
    }
    if (region) where.region = region

    return this.prisma.calendarEvent.findMany({
      where,
      orderBy: { scheduledAt: 'asc' },
      take: 500,
    })
  }

  @RequirePermissions('content_write')
  @Post('calendar/events')
  async createCalendarEvent(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CalendarEventDto.parse(body)
    return this.prisma.calendarEvent.create({
      data: {
        tenantId: t.id,
        title: dto.title,
        eventType: dto.eventType,
        scheduledAt: new Date(dto.scheduledAt),
        contentId: dto.contentId ?? undefined,
        region: dto.region ?? undefined,
        status: dto.status ?? 'pending',
        metadata: dto.metadata ?? undefined,
      },
    })
  }

  @RequirePermissions('content_write')
  @Patch('calendar/events/:id')
  async patchCalendarEvent(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.calendarEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Calendar event not found')
    const partial = CalendarEventDto.partial().parse(body)
    const data: Record<string, unknown> = { ...partial }
    if (partial.scheduledAt) data.scheduledAt = new Date(partial.scheduledAt)
    if (Object.keys(data).length === 0) throw new BadRequestException('No fields to update')
    return this.prisma.calendarEvent.update({ where: { id }, data })
  }

  @RequirePermissions('content_write')
  @Delete('calendar/events/:id')
  async deleteCalendarEvent(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.calendarEvent.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Calendar event not found')
    await this.prisma.calendarEvent.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('content_read')
  @Get('windowing-chains')
  async listChains(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.windowingChain.findMany({ where: { tenantId: t.id }, orderBy: { name: 'asc' } })
  }

  @RequirePermissions('content_write')
  @Post('windowing-chains')
  async createChain(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = WindowingChainDto.parse(body)
    return this.prisma.windowingChain.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        steps: dto.steps,
        contentType: dto.contentType ?? 'all',
        status: dto.status ?? 'active',
      },
    })
  }

  @RequirePermissions('content_write')
  @Patch('windowing-chains/:id')
  async patchChain(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.windowingChain.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Windowing chain not found')
    const dto = WindowingChainDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')
    return this.prisma.windowingChain.update({ where: { id }, data: dto })
  }

  @RequirePermissions('content_write')
  @Delete('windowing-chains/:id')
  async deleteChain(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.windowingChain.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Windowing chain not found')
    await this.prisma.windowingChain.delete({ where: { id } })
    return { ok: true }
  }

  /** Auto-archive and lifecycle policy config — chains cover windowing; policies stored as JSON on tenant metadata in future. */
  @RequirePermissions('content_read')
  @Get('lifecycle-policies')
  async listLifecyclePolicies(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const chains = await this.prisma.windowingChain.findMany({ where: { tenantId: t.id } })
    return {
      windowingChains: chains,
      autoArchiveNotes:
        'Configure storage tier transitions via pipeline storage policies; expiry automation uses rights windows and calendar events.',
    }
  }

  @RequirePermissions('content_read')
  @Get('tags')
  async listTags(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const tags = await this.prisma.tag.findMany({
      where: { tenantId: t.id },
      orderBy: { name: 'asc' },
    })
    return Promise.all(
      tags.map(async (tag) => {
        const usage = await this.prisma.content.count({
          where: { tenantId: t.id, tags: { has: tag.name } },
        })
        return { id: tag.id, name: tag.name, category: tag.category, curated: tag.curated, usage }
      }),
    )
  }

  @RequirePermissions('content_write')
  @Post('tags')
  async createTag(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = TagCreateDto.parse(body)
    return this.prisma.tag.create({
      data: {
        tenantId: t.id,
        name: dto.name.trim(),
        category: dto.category?.trim() || 'general',
        curated: dto.curated ?? false,
      },
    })
  }

  @RequirePermissions('content_write')
  @Patch('tags/:id')
  async patchTag(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.tag.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Tag not found')
    const dto = TagPatchDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields to update')
    const data: { name?: string; category?: string; curated?: boolean } = {}
    if (dto.name !== undefined) data.name = dto.name.trim()
    if (dto.category !== undefined) data.category = dto.category.trim()
    if (dto.curated !== undefined) data.curated = dto.curated
    return this.prisma.tag.update({ where: { id }, data })
  }

  @RequirePermissions('content_write')
  @Delete('tags/:id')
  async deleteTag(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.tag.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Tag not found')
    const tagName = existing.name
    await this.prisma.$transaction(async (tx) => {
      const affected = await tx.content.findMany({
        where: { tenantId: t.id, tags: { has: tagName } },
        select: { id: true, tags: true },
      })
      for (const row of affected) {
        const next = row.tags.filter((x) => x !== tagName)
        await tx.content.update({ where: { id: row.id }, data: { tags: next } })
      }
      await tx.tag.delete({ where: { id } })
    })
    return { ok: true }
  }

  /**
   * Queue subtitle/localization work: upserts a locale row and sets subtitle pipeline to `pending`.
   */
  @RequirePermissions('content_write')
  @Post('locale-variants/request')
  async requestLocaleVariant(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = LocaleVariantRequestDto.parse(body)
    const locale = dto.locale.trim()
    const content = await this.prisma.content.findFirst({
      where: { id: dto.contentId, tenantId: t.id },
    })
    if (!content) throw new NotFoundException('Content not found')
    return this.prisma.localeVariant.upsert({
      where: {
        tenantId_contentId_locale: { tenantId: t.id, contentId: dto.contentId, locale },
      },
      create: {
        tenantId: t.id,
        contentId: dto.contentId,
        locale,
        subtitleStatus: 'pending',
        audioStatus: 'missing',
      },
      update: {
        subtitleStatus: 'pending',
      },
    })
  }
}
