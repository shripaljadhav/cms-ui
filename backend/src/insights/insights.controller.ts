import { Body, Controller, Get, Post, Query } from '@nestjs/common'
import { z } from 'zod'
import { RequirePermissions } from '../rbac/permissions'
import { InsightsService } from './insights.service'

const QoeEventDto = z.object({
  ts: z.string().optional(),
  session_id: z.string().min(1),
  device: z.string().optional(),
  country: z.string().optional(),
  startup_ms: z.number().optional(),
  rebuffer_ratio: z.number().optional(),
  error_code: z.string().optional(),
})

const RevenueEventDto = z.object({
  ts: z.string().optional(),
  stream: z.string().min(1),
  amount: z.number(),
})

@Controller('/api/insights')
export class InsightsController {
  constructor(private readonly insights: InsightsService) {}

  @RequirePermissions('ops_read')
  @Post('/qoe-events')
  async ingestQoe(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = QoeEventDto.parse(body)
    await this.insights.ingestQoeEvent({ tenant, ...dto })
    return { ok: true }
  }

  @RequirePermissions('ops_read')
  @Post('/revenue-events')
  async ingestRevenue(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = RevenueEventDto.parse(body)
    await this.insights.ingestRevenueEvent({ tenant, ...dto })
    return { ok: true }
  }

  @RequirePermissions('ops_read')
  @Get('/qoe-metrics')
  async qoeMetrics(@Query('tenant') tenant = 'demo') {
    return this.insights.getQoeMetrics(tenant)
  }

  @RequirePermissions('ops_read')
  @Get('/revenue-breakdown')
  async revenueBreakdown(@Query('tenant') tenant = 'demo') {
    return this.insights.getRevenueBreakdown(tenant)
  }
}

