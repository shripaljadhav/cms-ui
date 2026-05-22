import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class EngagementService {
  constructor(private readonly prisma: PrismaService) {}

  // ======= POINTS RULES =======
  async listPointsRules(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.pointsRule.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createPointsRule(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.pointsRule.create({
      data: {
        tenantId: t.id,
        event: data.event ?? 'watch_minute',
        points: data.points ?? 1,
        multiplier: data.multiplier ?? 1.0,
        status: data.status ?? 'active',
      },
    })
  }

  async updatePointsRule(id: string, patch: any) {
    const existing = await this.prisma.pointsRule.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.pointsRule.update({
      where: { id },
      data: {
        event: patch.event ?? undefined,
        points: patch.points ?? undefined,
        multiplier: patch.multiplier ?? undefined,
        status: patch.status ?? undefined,
      },
    })
  }

  async deletePointsRule(id: string) {
    const existing = await this.prisma.pointsRule.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.pointsRule.delete({ where: { id } })
  }

  // ======= BADGES =======
  async listBadges(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.badge.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createBadge(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.badge.create({
      data: {
        tenantId: t.id,
        name: data.name ?? 'Untitled Badge',
        triggerRule: data.triggerRule ?? '',
        reward: data.reward ?? 0,
        status: data.status ?? 'active',
      },
    })
  }

  async updateBadge(id: string, patch: any) {
    const existing = await this.prisma.badge.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.badge.update({
      where: { id },
      data: {
        name: patch.name ?? undefined,
        triggerRule: patch.triggerRule ?? undefined,
        reward: patch.reward ?? undefined,
        status: patch.status ?? undefined,
      },
    })
  }

  async deleteBadge(id: string) {
    const existing = await this.prisma.badge.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.badge.delete({ where: { id } })
  }

  // ======= CHALLENGES =======
  async listChallenges(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.challenge.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createChallenge(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.challenge.create({
      data: {
        tenantId: t.id,
        name: data.name ?? 'Untitled Challenge',
        rule: data.rule ?? '',
        reward: data.reward ?? '',
        cohort: data.cohort,
        startDate: data.startDate ?? new Date(),
        endDate: data.endDate ?? new Date(),
        status: data.status ?? 'draft',
      },
    })
  }

  async launchChallenge(id: string) {
    const existing = await this.prisma.challenge.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.challenge.update({
      where: { id },
      data: { status: 'active' },
    })
  }

  async endChallenge(id: string) {
    const existing = await this.prisma.challenge.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.challenge.update({
      where: { id },
      data: { status: 'ended' },
    })
  }

  // ======= REWARDS =======
  async listRewards(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.reward.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createReward(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.reward.create({
      data: {
        tenantId: t.id,
        title: data.title ?? 'Untitled Reward',
        cost: data.cost ?? 100,
        rewardType: data.rewardType ?? 'tvod_credit',
        status: data.status ?? 'active',
      },
    })
  }

  async updateReward(id: string, patch: any) {
    const existing = await this.prisma.reward.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.reward.update({
      where: { id },
      data: {
        title: patch.title ?? undefined,
        cost: patch.cost ?? undefined,
        rewardType: patch.rewardType ?? undefined,
        status: patch.status ?? undefined,
      },
    })
  }

  async disableReward(id: string) {
    const existing = await this.prisma.reward.findUnique({ where: { id } })
    if (!existing) return null
    return this.prisma.reward.update({
      where: { id },
      data: { status: 'inactive' },
    })
  }

  // ======= LEADERBOARD =======
  async getLeaderboard(tenantKey: string, limit: number = 20) {
    const maxLimit = Math.min(Math.max(limit, 1), 100)
    // Return mock leaderboard data
    return Array.from({ length: 10 }, (_, i) => ({
      rank: i + 1,
      userId: `user_${i + 1}`,
      displayName: ['TopViewer', 'SeriesFan', 'MovieBinger', 'ActionLover', 'DramaQueen', 'HorrorFanatic', 'ComedyGuy', 'RomanceEnthusiast', 'ThrillerAddict', 'DocumentaryNerd'][i],
      points: Math.max(18420 - i * 1800, 100),
    }))
  }
}
