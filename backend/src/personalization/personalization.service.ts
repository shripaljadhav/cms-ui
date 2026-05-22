import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class PersonalizationService {
  constructor(private readonly prisma: PrismaService) {}

  async listStrategies(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.recommendationStrategy.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createStrategy(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.recommendationStrategy.create({
      data: {
        tenantId: t.id,
        name: data.name ?? 'Untitled Strategy',
        strategy: data.strategy ?? 'behavioral',
        cohort: data.cohort,
        surfaces: data.surfaces ?? ['home'],
        status: data.status ?? 'draft',
      },
    })
  }

  async updateStrategy(tenantKey: string, id: string, patch: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    const existing = await this.prisma.recommendationStrategy.findFirst({
      where: { id, tenantId: t.id },
    })
    if (!existing) return null
    return this.prisma.recommendationStrategy.update({
      where: { id },
      data: {
        name: patch.name ?? undefined,
        strategy: patch.strategy ?? undefined,
        cohort: patch.cohort ?? undefined,
        surfaces: patch.surfaces ?? undefined,
        status: patch.status ?? undefined,
      },
    })
  }

  async deleteStrategy(tenantKey: string, id: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    const existing = await this.prisma.recommendationStrategy.findFirst({
      where: { id, tenantId: t.id },
    })
    if (!existing) return null
    return this.prisma.recommendationStrategy.delete({ where: { id } })
  }

  async listExperiments(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.experiment.findMany({
      where: { tenantId: t.id },
      include: { strategy: true },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createExperiment(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.experiment.create({
      data: {
        tenantId: t.id,
        strategyId: data.strategyId,
        name: data.name ?? 'Untitled Experiment',
        splitPct: data.splitPct ?? 50,
        status: data.status ?? 'draft',
      },
      include: { strategy: true },
    })
  }

  async startExperiment(id: string) {
    const existing = await this.prisma.experiment.findUnique({
      where: { id },
      include: { strategy: true },
    })
    if (!existing) return null
    return this.prisma.experiment.update({
      where: { id },
      data: {
        status: 'running',
        startedAt: new Date(),
      },
      include: { strategy: true },
    })
  }

  async stopExperiment(id: string) {
    const existing = await this.prisma.experiment.findUnique({
      where: { id },
      include: { strategy: true },
    })
    if (!existing) return null
    return this.prisma.experiment.update({
      where: { id },
      data: {
        status: 'stopped',
        stoppedAt: new Date(),
      },
      include: { strategy: true },
    })
  }

  async listViewerProfiles(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.viewerProfileTemplate.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  async createViewerProfile(tenantKey: string, data: any) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return this.prisma.viewerProfileTemplate.create({
      data: {
        tenantId: t.id,
        name: data.name ?? 'Untitled Profile',
        ratingsLock: data.ratingsLock ?? 'none',
        downloads: data.downloads ?? false,
        concurrency: data.concurrency ?? 1,
        planId: data.planId,
        status: data.status ?? 'active',
      },
    })
  }

  async updateViewerProfile(id: string, patch: any) {
    const existing = await this.prisma.viewerProfileTemplate.findUnique({
      where: { id },
    })
    if (!existing) return null
    return this.prisma.viewerProfileTemplate.update({
      where: { id },
      data: {
        name: patch.name ?? undefined,
        ratingsLock: patch.ratingsLock ?? undefined,
        downloads: patch.downloads ?? undefined,
        concurrency: patch.concurrency ?? undefined,
        planId: patch.planId ?? undefined,
        status: patch.status ?? undefined,
      },
    })
  }

  async deleteViewerProfile(id: string) {
    const existing = await this.prisma.viewerProfileTemplate.findUnique({
      where: { id },
    })
    if (!existing) return null
    return this.prisma.viewerProfileTemplate.delete({ where: { id } })
  }
}
