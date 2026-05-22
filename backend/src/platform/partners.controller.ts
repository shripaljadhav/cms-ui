import {
  BadRequestException,
  Body,
  Controller,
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

const CreatePartnerDto = z.object({
  name: z.string().min(1),
  region: z.string().min(1),
  accessScope: z.array(z.string()).default([]),
  status: z.string().optional(),
})

const PatchPartnerDto = CreatePartnerDto.partial()

const FeedDto = z.object({
  format: z.string().min(1),
  endpointUrl: z.string().optional().nullable(),
  fieldMappings: z.any().optional(),
  status: z.string().optional(),
})

const AgreementDto = z.object({
  contentScope: z.array(z.string()),
  regions: z.array(z.string()),
  startDate: z.string().datetime(),
  endDate: z.string().datetime().optional().nullable(),
  revenueShare: z.number().min(0).max(100).optional(),
  status: z.string().optional(),
})

@Controller('/api/platform/partners')
export class PartnersController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('platform_admin')
  @Get()
  async list(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.partner.findMany({
      where: { tenantId: t.id },
      orderBy: { name: 'asc' },
      include: {
        feeds: true,
        agreements: { orderBy: { endDate: 'desc' }, take: 1 },
      },
    })
  }

  @RequirePermissions('platform_admin')
  @Post()
  async create(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreatePartnerDto.parse(body)
    return this.prisma.partner.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        region: dto.region,
        accessScope: dto.accessScope,
        status: dto.status ?? 'active',
      },
    })
  }

  @RequirePermissions('platform_admin')
  @Get(':id')
  async getOne(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const p = await this.prisma.partner.findFirst({
      where: { id, tenantId: t.id },
      include: { feeds: true, agreements: { orderBy: { startDate: 'desc' } } },
    })
    if (!p) throw new NotFoundException('Partner not found')
    return p
  }

  @RequirePermissions('platform_admin')
  @Patch(':id')
  async patch(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.partner.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Partner not found')
    const dto = PatchPartnerDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.partner.update({ where: { id }, data: dto })
  }

  @RequirePermissions('platform_admin')
  @Post(':id/feed')
  async upsertFeed(@Param('id') partnerId: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const partner = await this.prisma.partner.findFirst({ where: { id: partnerId, tenantId: t.id } })
    if (!partner) throw new NotFoundException('Partner not found')
    const dto = FeedDto.parse(body)
    return this.prisma.partnerFeed.create({
      data: {
        partnerId,
        format: dto.format,
        endpointUrl: dto.endpointUrl ?? undefined,
        fieldMappings: dto.fieldMappings ?? undefined,
        status: dto.status ?? 'active',
      },
    })
  }

  @RequirePermissions('platform_admin')
  @Post(':id/feed/test')
  async testFeed(@Param('id') partnerId: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const partner = await this.prisma.partner.findFirst({ where: { id: partnerId, tenantId: t.id } })
    if (!partner) throw new NotFoundException('Partner not found')
    const sample = { partner: partner.name, sampleTitleId: 'CNT-1001', pushedAt: new Date().toISOString() }
    return { ok: true, acknowledgement: 'received', payloadHash: 'sha256:demo', sample }
  }

  @RequirePermissions('platform_admin')
  @Post(':id/agreement')
  async createAgreement(@Param('id') partnerId: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const partner = await this.prisma.partner.findFirst({ where: { id: partnerId, tenantId: t.id } })
    if (!partner) throw new NotFoundException('Partner not found')
    const dto = AgreementDto.parse(body)
    return this.prisma.syndicationAgreement.create({
      data: {
        partnerId,
        contentScope: dto.contentScope,
        regions: dto.regions,
        startDate: new Date(dto.startDate),
        endDate: dto.endDate ? new Date(dto.endDate) : undefined,
        revenueShare: dto.revenueShare ?? 0,
        status: dto.status ?? 'active',
      },
    })
  }
}
