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

const TemplateDto = z.object({
  name: z.string().min(1),
  channel: z.enum(['push', 'email', 'sms']),
  subject: z.string().optional().nullable(),
  body: z.string().min(1),
  note: z.string().optional().nullable(),
})

const CampaignDto = z.object({
  name: z.string().min(1),
  templateId: z.string().optional().nullable(),
  channel: z.enum(['push', 'email', 'sms']),
  audience: z.string().min(1),
  schedule: z.string().optional().nullable(),
  status: z.string().optional(),
})

@Controller('/api/notifications')
export class NotificationsController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('ops_read')
  @Get('campaigns')
  async listCampaigns(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.notificationCampaign.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
      include: { template: true },
    })
  }

  @RequirePermissions('ops_write')
  @Post('campaigns')
  async createCampaign(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CampaignDto.parse(body)
    return this.prisma.notificationCampaign.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        templateId: dto.templateId ?? undefined,
        channel: dto.channel,
        audience: dto.audience,
        schedule: dto.schedule ?? undefined,
        status: dto.status ?? 'draft',
      },
    })
  }

  @RequirePermissions('ops_write')
  @Patch('campaigns/:id')
  async patchCampaign(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.notificationCampaign.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Campaign not found')
    const dto = CampaignDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.notificationCampaign.update({ where: { id }, data: dto })
  }

  @RequirePermissions('ops_write')
  @Delete('campaigns/:id')
  async deleteCampaign(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.notificationCampaign.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Campaign not found')
    await this.prisma.notificationCampaign.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('ops_read')
  @Get('templates')
  async listTemplates(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.notificationTemplate.findMany({
      where: { tenantId: t.id },
      orderBy: { name: 'asc' },
    })
  }

  @RequirePermissions('ops_write')
  @Post('templates')
  async createTemplate(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = TemplateDto.parse(body)
    return this.prisma.notificationTemplate.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        channel: dto.channel,
        subject: dto.subject ?? undefined,
        body: dto.body,
        note: dto.note ?? undefined,
      },
    })
  }

  @RequirePermissions('ops_write')
  @Delete('templates/:id')
  async deleteTemplate(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.notificationTemplate.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Template not found')
    await this.prisma.notificationTemplate.delete({ where: { id } })
    return { ok: true }
  }
}
