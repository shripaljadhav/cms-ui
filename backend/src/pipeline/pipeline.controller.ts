import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
} from '@nestjs/common'
import { TenantQuotaService } from '../platform/tenant-quota.service'
import { PrismaService } from '../prisma/prisma.service'
import { PipelineService } from './pipeline.service'
import { RequirePermissions } from '../rbac/permissions'
import {
  CreateJobDtoSchema,
  CreateProfileDtoSchema,
  CreateQcPolicyDtoSchema,
  CreateStoragePolicyDtoSchema,
  UpdateProfileDtoSchema,
  UpdateQcPolicyDtoSchema,
  UpdateStoragePolicyDtoSchema,
  parseZodBody,
} from './pipeline-dto'

@Controller('/api/pipeline')
export class PipelineController {
  constructor(
    private readonly prisma: PrismaService,
    private readonly service: PipelineService,
    private readonly tenantQuota: TenantQuotaService,
  ) {}

  @RequirePermissions('pipeline_read')
  @Get('/jobs')
  async list(@Query('tenant') tenant = 'demo', @Query('contentId') contentId?: string) {
    return this.service.listPipelineJobs(tenant, contentId)
  }

  @RequirePermissions('pipeline_read')
  @Get('/jobs/:id')
  async get(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    const job = await this.prisma.pipelineJob.findFirst({ where: { id, tenantId: t.id } })
    if (!job) throw new NotFoundException('Job not found')
    return job
  }

  @RequirePermissions('pipeline_write')
  @Post('/jobs/:id/retry')
  async retryJob(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.service.retryPipelineJob(tenant, id)
  }

  @RequirePermissions('pipeline_write')
  @Post('/content/:contentId/retry-failed')
  async retryFailedForContent(@Param('contentId') contentId: string, @Query('tenant') tenant = 'demo') {
    return this.service.retryFailedJobsForContent(tenant, contentId)
  }

  @RequirePermissions('pipeline_write')
  @Post('/content/:contentId/jobs')
  async createJob(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: unknown,
  ) {
    const dto = parseZodBody(CreateJobDtoSchema, body)
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')

    const content = await this.prisma.content.findFirst({ where: { id: contentId, tenantId: t.id } })
    if (!content) throw new NotFoundException('Content not found')

    await this.tenantQuota.assertPipelineJobAllowed(t.id, dto.type)

    let resolvedLiveEventId: string | undefined = dto.liveEventId?.trim() || undefined
    if (dto.type === 'live_vod' && !resolvedLiveEventId && dto.inputUri) {
      const m = /^live-archive:([^/?#\s]+)/.exec(dto.inputUri.trim())
      if (m) resolvedLiveEventId = m[1]
    }

    if (dto.type === 'live_vod' && resolvedLiveEventId) {
      const ev = await this.prisma.liveEvent.findFirst({
        where: { id: resolvedLiveEventId, tenantId: t.id },
      })
      if (!ev) throw new BadRequestException('Live event not found for this tenant')
    }

    const inputUri =
      dto.inputUri ??
      (dto.type === 'live_vod' && resolvedLiveEventId ? `live-archive:${resolvedLiveEventId}` : undefined)

    const data = {
      tenantId: t.id,
      contentId: content.id,
      type: dto.type,
      inputUri,
      status: 'queued' as const,
      progress: 0,
      logs: [`Queued ${dto.type} job`],
      ...(dto.type === 'live_vod' ? { liveEventId: resolvedLiveEventId ?? null } : {}),
    }

    return this.prisma.pipelineJob.create({ data })
  }

  @RequirePermissions('pipeline_read')
  @Get('profiles')
  async listProfiles(@Query('tenant') tenant = 'demo') {
    return this.service.listProfiles(tenant)
  }

  @RequirePermissions('pipeline_write')
  @Post('profiles')
  async createProfile(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(CreateProfileDtoSchema, body)
    return this.service.createProfile(tenant, dto)
  }

  @RequirePermissions('pipeline_write')
  @Patch('profiles/:id')
  async updateProfile(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(UpdateProfileDtoSchema, body)
    return this.service.updateProfile(tenant, id, dto)
  }

  @RequirePermissions('pipeline_write')
  @Delete('profiles/:id')
  async deleteProfile(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.service.deleteProfile(tenant, id)
  }

  @RequirePermissions('pipeline_read')
  @Get('qc')
  async listQcPolicies(@Query('tenant') tenant = 'demo') {
    return this.service.listQcPolicies(tenant)
  }

  @RequirePermissions('pipeline_write')
  @Post('qc')
  async createQcPolicy(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(CreateQcPolicyDtoSchema, body)
    return this.service.createQcPolicy(tenant, dto)
  }

  @RequirePermissions('pipeline_write')
  @Patch('qc/:id')
  async updateQcPolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(UpdateQcPolicyDtoSchema, body)
    return this.service.updateQcPolicy(tenant, id, dto)
  }

  @RequirePermissions('pipeline_read')
  @Get('storage/policies')
  async listStoragePolicies(@Query('tenant') tenant = 'demo') {
    return this.service.listStoragePolicies(tenant)
  }

  @RequirePermissions('pipeline_write')
  @Post('storage/policies')
  async createStoragePolicy(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(CreateStoragePolicyDtoSchema, body)
    return this.service.createStoragePolicy(tenant, dto)
  }

  @RequirePermissions('pipeline_write')
  @Patch('storage/policies/:id')
  async updateStoragePolicy(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = parseZodBody(UpdateStoragePolicyDtoSchema, body)
    return this.service.updateStoragePolicy(tenant, id, dto)
  }
}
