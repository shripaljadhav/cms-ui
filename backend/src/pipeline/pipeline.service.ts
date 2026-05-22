import { BadRequestException, ConflictException, Injectable, Logger, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class PipelineService {
  private readonly logger = new Logger(PipelineService.name)

  constructor(private readonly prisma: PrismaService) {}

  private async tenant(key: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  private handleUniqueConstraint(e: unknown, resourceLabel: string): never {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === 'P2002') {
      throw new ConflictException(`A ${resourceLabel} with this name already exists for this tenant.`)
    }
    this.logger.error(`Unexpected database error (${resourceLabel})`, e instanceof Error ? e.stack : String(e))
    throw e
  }

  async listPipelineJobs(tenantKey: string, contentId?: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.pipelineJob.findMany({
      where: { tenantId: t.id, ...(contentId ? { contentId } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 200,
    })
  }

  // Transcode Profiles
  async listProfiles(tenantKey: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.transcodeProfile.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'asc' },
    })
  }

  async createProfile(tenantKey: string, data: { name: string; codec: string; bitrate: string; resolution: string; fps?: string }) {
    const t = await this.tenant(tenantKey)
    try {
      return await this.prisma.transcodeProfile.create({
        data: {
          tenantId: t.id,
          name: data.name,
          codec: data.codec,
          bitrate: data.bitrate,
          resolution: data.resolution,
          format: 'HLS',
          status: 'active',
        },
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'transcode profile')
    }
  }

  async updateProfile(tenantKey: string, id: string, patch: { name?: string; codec?: string; bitrate?: string; resolution?: string; fps?: string }) {
    const t = await this.tenant(tenantKey)
    const existing = await this.prisma.transcodeProfile.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Transcode profile not found')
    const { fps: _drop, ...rest } = patch
    try {
      return await this.prisma.transcodeProfile.update({
        where: { id },
        data: rest,
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'transcode profile')
    }
  }

  async deleteProfile(tenantKey: string, id: string) {
    const t = await this.tenant(tenantKey)
    const existing = await this.prisma.transcodeProfile.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Transcode profile not found')
    await this.prisma.transcodeProfile.delete({ where: { id } })
    return { ok: true }
  }

  // QC Policies
  async listQcPolicies(tenantKey: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.qcPolicy.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'asc' },
    })
  }

  async createQcPolicy(
    tenantKey: string,
    data: { name: string; checks: string[]; blockPublish?: boolean; status?: string },
  ) {
    const t = await this.tenant(tenantKey)
    const checks = [...new Set(data.checks)]
    try {
      return await this.prisma.qcPolicy.create({
        data: {
          tenantId: t.id,
          name: data.name,
          checks,
          blockPublish: data.blockPublish ?? true,
          status: data.status ?? 'active',
        },
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'QC policy')
    }
  }

  async updateQcPolicy(
    tenantKey: string,
    id: string,
    patch: { name?: string; checks?: string[]; blockPublish?: boolean; status?: string },
  ) {
    const t = await this.tenant(tenantKey)
    const existing = await this.prisma.qcPolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('QC policy not found')
    const data = { ...patch }
    if (data.checks) data.checks = [...new Set(data.checks)]
    try {
      return await this.prisma.qcPolicy.update({
        where: { id },
        data,
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'QC policy')
    }
  }

  // Storage Policies
  async listStoragePolicies(tenantKey: string) {
    const t = await this.tenant(tenantKey)
    return this.prisma.storagePolicy.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'asc' },
    })
  }

  async createStoragePolicy(
    tenantKey: string,
    data: { name: string; tier: string; triggerDays: number; contentType?: string; status?: string },
  ) {
    const t = await this.tenant(tenantKey)
    try {
      return await this.prisma.storagePolicy.create({
        data: {
          tenantId: t.id,
          name: data.name,
          tier: data.tier,
          triggerDays: data.triggerDays,
          contentType: data.contentType?.trim() ? data.contentType.trim() : 'all',
          status: data.status ?? 'active',
        },
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'storage policy')
    }
  }

  async updateStoragePolicy(
    tenantKey: string,
    id: string,
    patch: { name?: string; tier?: string; triggerDays?: number; contentType?: string; status?: string },
  ) {
    const t = await this.tenant(tenantKey)
    const existing = await this.prisma.storagePolicy.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Storage policy not found')
    const data: typeof patch = { ...patch }
    if (data.contentType !== undefined) {
      data.contentType = data.contentType?.trim() ? data.contentType.trim() : 'all'
    }
    try {
      return await this.prisma.storagePolicy.update({
        where: { id },
        data,
      })
    } catch (e) {
      this.handleUniqueConstraint(e, 'storage policy')
    }
  }

  /** Reset failed jobs for a title so the pipeline worker picks them up again (createdAt order). */
  async retryFailedJobsForContent(tenantKey: string, contentId: string) {
    const t = await this.tenant(tenantKey)
    const content = await this.prisma.content.findFirst({ where: { id: contentId, tenantId: t.id } })
    if (!content) throw new NotFoundException('Content not found')

    const failed = await this.prisma.pipelineJob.findMany({
      where: { tenantId: t.id, contentId, status: 'failed' },
      orderBy: { createdAt: 'asc' },
    })
    const stamp = new Date().toISOString()
    for (const job of failed) {
      await this.prisma.pipelineJob.update({
        where: { id: job.id },
        data: {
          status: 'queued',
          progress: 0,
          error: null,
          outputUri: null,
          logs: { push: `Retry queued ${stamp}` },
        },
      })
    }
    return { retried: failed.length }
  }

  /** Reset one failed job to queued. */
  async retryPipelineJob(tenantKey: string, jobId: string) {
    const t = await this.tenant(tenantKey)
    const job = await this.prisma.pipelineJob.findFirst({ where: { id: jobId, tenantId: t.id } })
    if (!job) throw new NotFoundException('Job not found')
    if (job.status !== 'failed') {
      throw new BadRequestException('Only failed jobs can be retried')
    }
    return this.prisma.pipelineJob.update({
      where: { id: job.id },
      data: {
        status: 'queued',
        progress: 0,
        error: null,
        outputUri: null,
        logs: { push: `Retry queued ${new Date().toISOString()}` },
      },
    })
  }
}
