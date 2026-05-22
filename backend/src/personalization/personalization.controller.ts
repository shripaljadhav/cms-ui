import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { PersonalizationService } from './personalization.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/personalization')
export class PersonalizationController {
  constructor(private readonly personalization: PersonalizationService) {}

  // ======= STRATEGIES =======
  @RequirePermissions('ops_read')
  @Get('strategies')
  async listStrategies(@Query('tenant') tenant = 'demo') {
    return this.personalization.listStrategies(tenant)
  }

  @RequirePermissions('ops_write')
  @Post('strategies')
  async createStrategy(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.personalization.createStrategy(tenant, body)
  }

  @RequirePermissions('ops_write')
  @Patch('strategies/:id')
  async updateStrategy(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: any,
  ) {
    const updated = await this.personalization.updateStrategy(tenant, id, body)
    if (!updated) throw new NotFoundException('Strategy not found')
    return updated
  }

  @RequirePermissions('ops_write')
  @Delete('strategies/:id')
  async deleteStrategy(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const deleted = await this.personalization.deleteStrategy(tenant, id)
    if (!deleted) throw new NotFoundException('Strategy not found')
    return deleted
  }

  // ======= EXPERIMENTS =======
  @RequirePermissions('ops_read')
  @Get('experiments')
  async listExperiments(@Query('tenant') tenant = 'demo') {
    return this.personalization.listExperiments(tenant)
  }

  @RequirePermissions('ops_write')
  @Post('experiments')
  async createExperiment(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.personalization.createExperiment(tenant, body)
  }

  @RequirePermissions('ops_write')
  @Post('experiments/:id/start')
  async startExperiment(@Param('id') id: string) {
    const started = await this.personalization.startExperiment(id)
    if (!started) throw new NotFoundException('Experiment not found')
    return started
  }

  @RequirePermissions('ops_write')
  @Post('experiments/:id/stop')
  async stopExperiment(@Param('id') id: string) {
    const stopped = await this.personalization.stopExperiment(id)
    if (!stopped) throw new NotFoundException('Experiment not found')
    return stopped
  }

  // ======= VIEWER PROFILES =======
  @RequirePermissions('monetization_read')
  @Get('viewer-profiles')
  async listViewerProfiles(@Query('tenant') tenant = 'demo') {
    return this.personalization.listViewerProfiles(tenant)
  }

  @RequirePermissions('monetization_write')
  @Post('viewer-profiles')
  async createViewerProfile(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.personalization.createViewerProfile(tenant, body)
  }

  @RequirePermissions('monetization_write')
  @Patch('viewer-profiles/:id')
  async updateViewerProfile(@Param('id') id: string, @Body() body: any) {
    const updated = await this.personalization.updateViewerProfile(id, body)
    if (!updated) throw new NotFoundException('Viewer profile not found')
    return updated
  }

  @RequirePermissions('monetization_write')
  @Delete('viewer-profiles/:id')
  async deleteViewerProfile(@Param('id') id: string) {
    const deleted = await this.personalization.deleteViewerProfile(id)
    if (!deleted) throw new NotFoundException('Viewer profile not found')
    return deleted
  }
}
