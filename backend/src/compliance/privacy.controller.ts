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

const ProgramDto = z.object({
  topic: z.string().min(1),
  regions: z.string().min(1),
  status: z.string().optional(),
  notes: z.string().optional().nullable(),
})

@Controller('/api/compliance/privacy')
export class PrivacyController {
  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('ops_read')
  @Get('programs')
  async listPrograms(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.privacyProgram.findMany({
      where: { tenantId: t.id },
      orderBy: { topic: 'asc' },
    })
  }

  @RequirePermissions('ops_write')
  @Post('programs')
  async createProgram(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = ProgramDto.parse(body)
    return this.prisma.privacyProgram.create({
      data: {
        tenantId: t.id,
        topic: dto.topic,
        regions: dto.regions,
        status: dto.status ?? 'active',
        notes: dto.notes ?? undefined,
      },
    })
  }

  @RequirePermissions('ops_write')
  @Patch('programs/:id')
  async patchProgram(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.privacyProgram.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Program not found')
    const dto = ProgramDto.partial().parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('No fields')
    return this.prisma.privacyProgram.update({ where: { id }, data: dto })
  }

  @RequirePermissions('ops_write')
  @Delete('programs/:id')
  async deleteProgram(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.privacyProgram.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Program not found')
    await this.prisma.privacyProgram.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('ops_write')
  @Post('programs/:id/dpia')
  async recordDpia(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: { note?: string; recordedBy: string },
  ) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.privacyProgram.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Program not found')

    const now = new Date()
    await this.prisma.auditEvent.create({
      data: {
        tenantId: t.id,
        actor: body.recordedBy,
        action: 'compliance.privacy.dpia_recorded',
        target: `privacyProgram:${id}`,
        metadata: { topic: existing.topic, note: body.note ?? '' } as object,
      },
    })

    return this.prisma.privacyProgram.update({
      where: { id },
      data: { lastReview: now, notes: body.note ?? existing.notes },
    })
  }
}
