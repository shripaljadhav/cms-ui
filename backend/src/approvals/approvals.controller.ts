import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common'
import { z } from 'zod'
import type { Request } from 'express'
import { ApprovalsService } from './approvals.service'
import { RequirePermissions } from '../rbac/permissions'

const CreateDto = z.object({
  requestedBy: z.string(),
  action: z.string(),
  targetType: z.string(),
  targetId: z.string(),
  payload: z.any(),
})

const ReviewDto = z.object({
  reviewedBy: z.string().optional(),
  reviewNote: z.string().optional(),
})

@Controller('/api/approvals')
export class ApprovalsController {
  constructor(private readonly svc: ApprovalsService) {}

  @RequirePermissions('ops_read')
  @Get('governance')
  governance() {
    return this.svc.governance()
  }

  @RequirePermissions('ops_read')
  @Get()
  list(@Query('tenant') tenant = 'demo', @Query('status') status?: string) {
    return this.svc.list(tenant, status)
  }

  @RequirePermissions('ops_read')
  @Post()
  create(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    return this.svc.create(tenant, CreateDto.parse(body))
  }

  @RequirePermissions('ops_write')
  @Patch(':id/approve')
  approve(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    const dto = ReviewDto.parse(body)
    const user = req.user as { email?: string } | undefined
    const reviewedBy = dto.reviewedBy?.trim() || user?.email || ''
    return this.svc.approve(tenant, id, reviewedBy, dto.reviewNote)
  }

  @RequirePermissions('ops_write')
  @Patch(':id/reject')
  reject(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: unknown,
    @Req() req: Request,
  ) {
    const dto = ReviewDto.parse(body)
    const user = req.user as { email?: string } | undefined
    const reviewedBy = dto.reviewedBy?.trim() || user?.email || ''
    return this.svc.reject(tenant, id, reviewedBy, dto.reviewNote ?? '')
  }
}
