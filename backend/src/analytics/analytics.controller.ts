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

const ReportDto = z.object({
  name: z.string().min(1),
  metrics: z.array(z.string()).default([]),
  frequency: z.enum(['daily', 'weekly', 'monthly']),
  channel: z.enum(['email', 'webhook']),
  destination: z.string().min(1),
  format: z.enum(['csv', 'json']).optional(),
  status: z.string().optional(),
})

@Controller('/api/analytics')
export class AnalyticsController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('ops_read')
  @Get('kpis')
  async kpis(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const [totalTitles, published, memberships, jobs, failedJobs] = await Promise.all([
      this.prisma.content.count({ where: { tenantId: t.id } }),
      this.prisma.content.count({
        where: { tenantId: t.id, publishingStatus: { equals: 'Published', mode: 'insensitive' } },
      }),
      this.prisma.membership.count({ where: { tenantId: t.id } }),
      this.prisma.pipelineJob.count({
        where: { tenantId: t.id, status: { in: ['queued', 'running'] } },
      }),
      this.prisma.pipelineJob.count({
        where: { tenantId: t.id, status: 'failed' },
      }),
    ])

    return {
      totalTitles,
      publishedTitles: published,
      staffAccounts: memberships,
      pipelineJobsActive: jobs,
      pipelineJobsFailed: failedJobs,
      modeledMau: Math.max(10_000, totalTitles * 45_000 + memberships * 1200),
      modeledMauNote: 'Illustrative MAU from catalog depth + staff scale — replace with warehouse feed in production.',
      computedAt: new Date().toISOString(),
    }
  }

  @RequirePermissions('ops_read')
  @Get('content-performance')
  async contentPerformance(@Query('tenant') tenant = 'demo', @Query('limit') limit?: string) {
    const t = await this.tenantRow(tenant)
    const take = Math.min(Math.max(limit ? Number(limit) : 25, 1), 100)
    const rows = await this.prisma.content.findMany({
      where: { tenantId: t.id },
      orderBy: { updatedAt: 'desc' },
      take,
      select: {
        id: true,
        title: true,
        performanceMetric: true,
        performanceRevenue: true,
        monetization: true,
        publishingStatus: true,
      },
    })

    return rows.map((r) => ({
      title: r.title,
      contentId: r.id,
      completion: r.performanceMetric ?? '—',
      revenue: r.performanceRevenue ?? '—',
      monetization: r.monetization,
      status: r.publishingStatus ?? r.monetization,
    }))
  }

  @RequirePermissions('ops_read')
  @Get('audience-segments')
  async audienceSegments() {
    return [
      { name: 'Premium binge viewers', sharePercent: 32, note: 'High watch time, strong completion' },
      { name: 'AVOD casual viewers', sharePercent: 28, note: 'Strong fill rate, lower session duration' },
      { name: 'Short-form daily users', sharePercent: 24, note: 'High return frequency, mobile first' },
      { name: 'Sports / live-event traffic', sharePercent: 16, note: 'Peak concurrency during live windows' },
    ]
  }

  @RequirePermissions('ops_read')
  @Get('scheduled-reports')
  async listReports(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.scheduledReport.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  @RequirePermissions('ops_write')
  @Post('scheduled-reports')
  async createReport(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = ReportDto.parse(body)
    return this.prisma.scheduledReport.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        metrics: dto.metrics,
        frequency: dto.frequency,
        channel: dto.channel,
        destination: dto.destination,
        format: dto.format ?? 'csv',
        status: dto.status ?? 'active',
      },
    })
  }

  @RequirePermissions('ops_write')
  @Patch('scheduled-reports/:id')
  async patchReport(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.scheduledReport.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Report not found')
    const dto = ReportDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.scheduledReport.update({ where: { id }, data: dto })
  }

  @RequirePermissions('ops_write')
  @Delete('scheduled-reports/:id')
  async deleteReport(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.scheduledReport.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Report not found')
    await this.prisma.scheduledReport.delete({ where: { id } })
    return { ok: true }
  }
}
