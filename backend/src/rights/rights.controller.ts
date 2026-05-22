import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { RightsService } from './rights.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/rights-windows')
export class RightsController {
  constructor(private readonly rights: RightsService) {}

  @RequirePermissions('content_read')
  @Get()
  async list(@Query('tenant') tenant = 'demo') {
    return this.rights.listWindows(tenant)
  }

  @RequirePermissions('content_write')
  @Post('import')
  async importCsv(@Query('tenant') tenant = 'demo', @Body() body: Record<string, unknown>) {
    const csv = typeof body?.csv === 'string' ? body.csv : ''
    return this.rights.importFromCsv(tenant, csv)
  }

  @RequirePermissions('content_write')
  @Post()
  async create(@Query('tenant') tenant = 'demo', @Body() body: Record<string, unknown>) {
    const coerced = this.rights.coerceCreateBody(body)
    return this.rights.createWindow(tenant, coerced)
  }

  @RequirePermissions('content_write')
  @Patch(':id')
  async patch(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    const coerced = this.rights.coercePatchBody(body)
    return this.rights.updateWindow(tenant, id, coerced)
  }

  @RequirePermissions('content_write')
  @Delete(':id')
  async remove(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.rights.deleteWindow(tenant, id)
  }
}
