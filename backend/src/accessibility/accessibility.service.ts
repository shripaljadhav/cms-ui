import { Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class AccessibilityService {
  constructor(private readonly prisma: PrismaService) {}

  async getCoverage(tenantKey: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    const totalPublished = await this.prisma.content.count({
      where: { tenantId: tenant.id, status: 'Published' },
    })

    const captionTracks = await this.prisma.captionTrack.findMany({
      where: { tenantId: tenant.id },
      select: { contentId: true },
      distinct: ['contentId'],
    })

    const withCaptions = captionTracks.length
    const ccCoveragePercent = totalPublished > 0 ? (withCaptions / totalPublished) * 100 : 0

    return {
      totalPublished,
      withCaptions,
      ccCoveragePercent: Math.round(ccCoveragePercent * 100) / 100,
      withAD: 0,
      adCoveragePercent: 0,
      policyDeadline: '2029-02-06',
    }
  }

  async listCaptionTracks(tenantKey: string, contentId?: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.captionTrack.findMany({
      where: {
        tenantId: tenant.id,
        ...(contentId ? { contentId } : {}),
      },
      include: {
        content: {
          select: { title: true },
        },
      },
    })
  }

  async createCaptionTrack(
    tenantKey: string,
    data: {
      contentId: string
      locale: string
      format: string
      uri: string
    },
  ) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.captionTrack.create({
      data: {
        tenantId: tenant.id,
        contentId: data.contentId,
        locale: data.locale,
        format: data.format,
        uri: data.uri,
        qaStatus: 'pending',
      },
    })
  }

  async deleteCaptionTrack(id: string) {
    return this.prisma.captionTrack.delete({
      where: { id },
    })
  }

  async runCaptionQa(id: string) {
    return this.prisma.captionTrack.update({
      where: { id },
      data: {
        syncScore: Math.floor(75 + Math.random() * 23),
        occlusionRisk: ['low', 'medium'][Math.floor(Math.random() * 2)],
        qaStatus: 'passed',
      },
    })
  }

  async listPolicies(tenantKey: string) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.accessibilityPolicy.findMany({
      where: { tenantId: tenant.id },
    })
  }

  async createPolicy(tenantKey: string, data: any) {
    const tenant = await this.prisma.tenant.findUnique({
      where: { key: tenantKey },
    })
    if (!tenant) throw new NotFoundException('Tenant not found')

    return this.prisma.accessibilityPolicy.create({
      data: {
        tenantId: tenant.id,
        name: data.name ?? 'Policy',
        requiredTier: data.requiredTier ?? 'cc_only',
        contentScope: data.contentScope ?? 'all',
        complianceDate: new Date(data.complianceDate ?? '2029-02-06'),
        blockPublish: data.blockPublish ?? false,
        status: data.status ?? 'active',
      },
    })
  }

  async updatePolicy(id: string, patch: any) {
    return this.prisma.accessibilityPolicy.update({
      where: { id },
      data: {
        name: patch.name,
        requiredTier: patch.requiredTier,
        contentScope: patch.contentScope,
        complianceDate: patch.complianceDate ? new Date(patch.complianceDate) : undefined,
        blockPublish: patch.blockPublish,
        status: patch.status,
      },
    })
  }
}
