import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { ComplianceService } from './compliance.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/compliance/india')
export class ComplianceController {
  constructor(private readonly compliance: ComplianceService) {}

  @RequirePermissions('ops_read')
  @Get('dashboard')
  async dashboard(@Query('tenant') tenantKey = 'demo') {
    const d = await this.compliance.getDashboard(tenantKey)
    return { ...d, tenantKey }
  }

  @RequirePermissions('ops_read')
  @Get('gro/cases')
  async listCases(
    @Query('tenant') tenantKey = 'demo',
    @Query('status') status?: string,
    @Query('level') level?: string,
  ) {
    return this.compliance.listCases(tenantKey, { status, level })
  }

  @RequirePermissions('ops_write')
  @Post('gro/cases')
  async createCase(
    @Query('tenant') tenantKey = 'demo',
    @Body()
    body: {
      complainant: string
      email: string
      contentId?: string
      description: string
    },
  ) {
    return this.compliance.createCase(tenantKey, body)
  }

  @RequirePermissions('ops_write')
  @Patch('gro/cases/:id')
  async patchCase(
    @Param('id') id: string,
    @Query('tenant') tenantKey = 'demo',
    @Body()
    body: {
      action: 'acknowledge' | 'resolve' | 'escalate' | 'close'
      note?: string
      escalationLevel?: 'L2' | 'L3'
      escalationRef?: string
    },
  ) {
    switch (body.action) {
      case 'acknowledge':
        return this.compliance.acknowledgeCase(id)
      case 'resolve':
        return this.compliance.resolveCase(id, body.note ?? '')
      case 'escalate':
        return this.compliance.escalateCase(id, {
          level: body.escalationLevel ?? 'L2',
          ref: body.escalationRef,
        })
      case 'close':
        return this.compliance.closeCase(id)
      default:
        throw new NotFoundException('Unknown action')
    }
  }

  @RequirePermissions('ops_read')
  @Get('officers')
  async listOfficers(@Query('tenant') tenantKey = 'demo') {
    return this.compliance.listOfficers(tenantKey)
  }

  @RequirePermissions('ops_write')
  @Post('officers')
  async upsertOfficer(
    @Query('tenant') tenantKey = 'demo',
    @Body()
    body: {
      role: string
      name: string
      email: string
      phone?: string
      indiaResident?: boolean
    },
  ) {
    return this.compliance.upsertOfficer(tenantKey, body)
  }

  @RequirePermissions('ops_write')
  @Delete('officers/:id')
  async deleteOfficer(@Param('id') id: string) {
    return this.compliance.deleteOfficer(id)
  }

  @RequirePermissions('ops_read')
  @Post('reports/generate')
  async generateReport(@Query('tenant') tenantKey = 'demo') {
    return this.compliance.generateReport(tenantKey)
  }
}
