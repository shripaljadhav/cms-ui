import {
  BadRequestException,
  Body,
  ConflictException,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common'
import type { Request } from 'express'
import { z } from 'zod'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

const CreateModerationCaseDto = z.object({
  title: z.string().min(1),
  reason: z.string().min(1),
  severity: z.string().max(32).optional(),
  source: z.string().max(160).optional(),
  contentId: z.string().optional().nullable(),
  caseCode: z.string().min(4).max(40).optional(),
  status: z.string().max(32).optional(),
})

function resolveTenantKey(req: Request, qTenant?: string): string {
  const h = req.headers['x-tenant-key'] ?? req.headers['x-tenant']
  if (typeof h === 'string' && h.trim()) return h.trim()
  if (qTenant && String(qTenant).trim()) return String(qTenant).trim()
  return 'demo'
}

@Controller('/api/moderation')
export class ModerationController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('content_read')
  @Get('queue')
  async queue(@Query('tenant') tenant: string | undefined, @Req() req: Request) {
    const t = await this.tenantRow(resolveTenantKey(req, tenant))
    const cases = await this.prisma.moderationCase.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
    return cases.map((c) => ({
      id: c.caseCode,
      internalId: c.id,
      title: c.title,
      reason: c.reason,
      severity: c.severity,
      source: c.source,
      status: c.status,
      contentId: c.contentId,
    }))
  }

  @RequirePermissions('content_write')
  @Post('cases')
  async createCase(
    @Query('tenant') tenant: string | undefined,
    @Req() req: Request,
    @Body() body: unknown,
  ) {
    const t = await this.tenantRow(resolveTenantKey(req, tenant))
    const dto = CreateModerationCaseDto.parse(body)
    let caseCode = dto.caseCode?.trim()
    if (!caseCode) {
      caseCode = `MOD-${Date.now().toString(36).toUpperCase()}`
    }
    const taken = await this.prisma.moderationCase.findFirst({
      where: { tenantId: t.id, caseCode },
    })
    if (taken) throw new ConflictException(`Case code "${caseCode}" is already in use`)
    if (dto.contentId) {
      const content = await this.prisma.content.findFirst({
        where: { id: dto.contentId, tenantId: t.id },
      })
      if (!content) throw new NotFoundException('Content not found')
    }
    return this.prisma.moderationCase.create({
      data: {
        tenantId: t.id,
        caseCode,
        title: dto.title.trim(),
        reason: dto.reason.trim(),
        severity: dto.severity?.trim() || 'Medium',
        source: dto.source?.trim() || 'CMS',
        status: dto.status?.trim() || 'Pending',
        contentId: dto.contentId ?? null,
      },
    })
  }

  @RequirePermissions('content_write')
  @Patch('cases/:id')
  async patchCase(
    @Param('id') id: string,
    @Query('tenant') tenant: string | undefined,
    @Req() req: Request,
    @Body() body: { status?: string },
  ) {
    const t = await this.tenantRow(resolveTenantKey(req, tenant))
    const row = await this.prisma.moderationCase.findFirst({
      where: { tenantId: t.id, OR: [{ id }, { caseCode: id }] },
    })
    if (!row) throw new NotFoundException('Case not found')
    const status = typeof body?.status === 'string' ? body.status : undefined
    if (!status) throw new BadRequestException('status is required')
    return this.prisma.moderationCase.update({
      where: { id: row.id },
      data: { status },
    })
  }
}
