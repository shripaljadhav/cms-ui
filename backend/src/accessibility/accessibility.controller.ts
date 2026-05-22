import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { AccessibilityService } from './accessibility.service'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/accessibility')
export class AccessibilityController {
  constructor(
    private readonly accessibility: AccessibilityService,
    private readonly prisma: PrismaService,
  ) {}

  @RequirePermissions('ops_read')
  @Get('coverage')
  async getCoverage(@Query('tenant') tenant = 'demo') {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.getCoverage(tenant)
  }

  @RequirePermissions('pipeline_read')
  @Get('captions')
  async listCaptions(@Query('tenant') tenant = 'demo', @Query('contentId') contentId?: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.listCaptionTracks(tenant, contentId)
  }

  @RequirePermissions('pipeline_write')
  @Post('captions')
  async createCaption(
    @Query('tenant') tenant = 'demo',
    @Body()
    body: {
      contentId: string
      locale: string
      format: string
      uri: string
    },
  ) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.createCaptionTrack(tenant, body)
  }

  @RequirePermissions('pipeline_write')
  @Delete('captions/:id')
  async deleteCaption(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.deleteCaptionTrack(id)
  }

  @RequirePermissions('pipeline_write')
  @Post('captions/:id/qa')
  async runCaptionQa(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.runCaptionQa(id)
  }

  @RequirePermissions('ops_read')
  @Get('policies')
  async listPolicies(@Query('tenant') tenant = 'demo') {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.listPolicies(tenant)
  }

  @RequirePermissions('content_write')
  @Post('policies')
  async createPolicy(@Query('tenant') tenant = 'demo', @Body() body: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.createPolicy(tenant, body)
  }

  @RequirePermissions('content_write')
  @Patch('policies/:id')
  async updatePolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.accessibility.updatePolicy(id, body)
  }
}
