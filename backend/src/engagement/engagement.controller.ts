import { Body, Controller, Delete, Get, NotFoundException, Param, Patch, Post, Query } from '@nestjs/common'
import { EngagementService } from './engagement.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/engagement')
export class EngagementController {
  constructor(private readonly engagement: EngagementService) {}

  // ======= POINTS RULES =======
  @RequirePermissions('ops_read')
  @Get('points-rules')
  async listPointsRules(@Query('tenant') tenant = 'demo') {
    return this.engagement.listPointsRules(tenant)
  }

  @RequirePermissions('platform_admin')
  @Post('points-rules')
  async createPointsRule(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.engagement.createPointsRule(tenant, body)
  }

  @RequirePermissions('platform_admin')
  @Patch('points-rules/:id')
  async updatePointsRule(@Param('id') id: string, @Body() body: any) {
    const updated = await this.engagement.updatePointsRule(id, body)
    if (!updated) throw new NotFoundException('Points rule not found')
    return updated
  }

  @RequirePermissions('platform_admin')
  @Delete('points-rules/:id')
  async deletePointsRule(@Param('id') id: string) {
    const deleted = await this.engagement.deletePointsRule(id)
    if (!deleted) throw new NotFoundException('Points rule not found')
    return deleted
  }

  // ======= BADGES =======
  @RequirePermissions('ops_read')
  @Get('badges')
  async listBadges(@Query('tenant') tenant = 'demo') {
    return this.engagement.listBadges(tenant)
  }

  @RequirePermissions('platform_admin')
  @Post('badges')
  async createBadge(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.engagement.createBadge(tenant, body)
  }

  @RequirePermissions('platform_admin')
  @Patch('badges/:id')
  async updateBadge(@Param('id') id: string, @Body() body: any) {
    const updated = await this.engagement.updateBadge(id, body)
    if (!updated) throw new NotFoundException('Badge not found')
    return updated
  }

  @RequirePermissions('platform_admin')
  @Delete('badges/:id')
  async deleteBadge(@Param('id') id: string) {
    const deleted = await this.engagement.deleteBadge(id)
    if (!deleted) throw new NotFoundException('Badge not found')
    return deleted
  }

  // ======= CHALLENGES =======
  @RequirePermissions('ops_read')
  @Get('challenges')
  async listChallenges(@Query('tenant') tenant = 'demo') {
    return this.engagement.listChallenges(tenant)
  }

  @RequirePermissions('platform_admin')
  @Post('challenges')
  async createChallenge(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.engagement.createChallenge(tenant, body)
  }

  @RequirePermissions('platform_admin')
  @Post('challenges/:id/launch')
  async launchChallenge(@Param('id') id: string) {
    const launched = await this.engagement.launchChallenge(id)
    if (!launched) throw new NotFoundException('Challenge not found')
    return launched
  }

  @RequirePermissions('platform_admin')
  @Post('challenges/:id/end')
  async endChallenge(@Param('id') id: string) {
    const ended = await this.engagement.endChallenge(id)
    if (!ended) throw new NotFoundException('Challenge not found')
    return ended
  }

  // ======= REWARDS =======
  @RequirePermissions('ops_read')
  @Get('rewards')
  async listRewards(@Query('tenant') tenant = 'demo') {
    return this.engagement.listRewards(tenant)
  }

  @RequirePermissions('platform_admin')
  @Post('rewards')
  async createReward(@Query('tenant') tenant = 'demo', @Body() body: any) {
    return this.engagement.createReward(tenant, body)
  }

  @RequirePermissions('platform_admin')
  @Patch('rewards/:id')
  async updateReward(@Param('id') id: string, @Body() body: any) {
    const updated = await this.engagement.updateReward(id, body)
    if (!updated) throw new NotFoundException('Reward not found')
    return updated
  }

  @RequirePermissions('platform_admin')
  @Post('rewards/:id/disable')
  async disableReward(@Param('id') id: string) {
    const disabled = await this.engagement.disableReward(id)
    if (!disabled) throw new NotFoundException('Reward not found')
    return disabled
  }

  // ======= LEADERBOARD =======
  @RequirePermissions('ops_read')
  @Get('leaderboard')
  async getLeaderboard(@Query('tenant') tenant = 'demo', @Query('limit') limit?: string) {
    return this.engagement.getLeaderboard(tenant, limit ? Number(limit) : 20)
  }
}
