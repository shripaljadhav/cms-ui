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

const JobDto = z.object({
  name: z.string().min(1),
  model: z.string().min(1),
  coverage: z.string().min(1),
  qa: z.string().optional(),
  status: z.string().optional(),
  contentId: z.string().optional().nullable(),
})

@Controller('/api/ai')
export class AiController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('ops_read')
  @Get('jobs')
  async listJobs(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.aiContentJob.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  }

  @RequirePermissions('ops_write')
  @Post('jobs')
  async createJob(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = JobDto.parse(body)
    return this.prisma.aiContentJob.create({
      data: {
        tenantId: t.id,
        name: dto.name,
        model: dto.model,
        coverage: dto.coverage,
        qa: dto.qa ?? 'pending',
        status: dto.status ?? 'queued',
        contentId: dto.contentId ?? undefined,
      },
    })
  }

  @RequirePermissions('ops_write')
  @Patch('jobs/:id')
  async patchJob(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.aiContentJob.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Job not found')
    const dto = JobDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.aiContentJob.update({ where: { id }, data: dto })
  }
}
