import { PutObjectCommand } from '@aws-sdk/client-s3'
import { Prisma } from '@prisma/client'
import {
  BadRequestException,
  Body,
  Controller,
  NotFoundException,
  Param,
  Post,
  Query,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { TenantQuotaService } from '../platform/tenant-quota.service'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'
import { createS3Client } from '../storage/s3.client'

const IMAGE_UPLOAD = { limits: { fileSize: 25 * 1024 * 1024 } }

@Controller('/api/uploads')
export class UploadController {
  private readonly s3 = createS3Client()

  constructor(
    private readonly prisma: PrismaService,
    private readonly tenantQuota: TenantQuotaService,
  ) {}

  @RequirePermissions('content_write')
  @Post('/content/:contentId/poster')
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD))
  async uploadPoster(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @UploadedFile() file?: any,
  ) {
    return this.uploadImageAsset(contentId, tenant, file, 'poster', 'posterKey')
  }

  @RequirePermissions('content_write')
  @Post('/content/:contentId/banner')
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD))
  async uploadBanner(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @UploadedFile() file?: any,
  ) {
    return this.uploadImageAsset(contentId, tenant, file, 'banner', 'bannerKey')
  }

  @RequirePermissions('content_write')
  @Post('/content/:contentId/thumbnail')
  @UseInterceptors(FileInterceptor('file', IMAGE_UPLOAD))
  async uploadThumbnail(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @UploadedFile() file?: any,
  ) {
    return this.uploadImageAsset(contentId, tenant, file, 'thumbnail', 'thumbnailKey')
  }

  private async uploadImageAsset(
    contentId: string,
    tenant: string,
    file: any,
    folder: string,
    prismaField: 'posterKey' | 'bannerKey' | 'thumbnailKey',
  ) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    const content = await this.prisma.content.findFirst({ where: { id: contentId, tenantId: t.id } })
    if (!content) throw new NotFoundException('Content not found')
    if (!file) throw new BadRequestException('Missing file')

    const bucket = process.env.S3_BUCKET ?? 'ottcms'
    const objectKey = `${t.key}/content/${contentId}/${folder}/${Date.now()}-${file.originalname.replace(/[^\w.\-]/g, '_')}`
    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype || 'application/octet-stream',
      }),
    )

    await this.prisma.content.update({
      where: { id: content.id },
      data: { [prismaField]: objectKey },
    })

    return { ok: true, key: objectKey }
  }

  @RequirePermissions('pipeline_write')
  @Post('/content/:contentId/source')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 5 * 1024 * 1024 * 1024 } }))
  async uploadSource(
    @Param('contentId') contentId: string,
    @Query('tenant') tenant = 'demo',
    @UploadedFile() file?: any,
    @Body() _body?: any,
  ) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!t) throw new NotFoundException('Tenant not found')
    const content = await this.prisma.content.findFirst({ where: { id: contentId, tenantId: t.id } })
    if (!content) throw new NotFoundException('Content not found')
    if (!file) throw new BadRequestException('Missing file')

    const bucket = process.env.S3_BUCKET ?? 'ottcms'
    const objectKey = `${t.key}/content/${contentId}/source/${Date.now()}-${file.originalname}`
    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype,
      }),
    )

    const inputUri = `s3://${bucket}/${objectKey}`

    // Replace prior run: new master file supersedes old jobs and packaged output (production-style single active run).
    await this.prisma.pipelineJob.deleteMany({ where: { contentId: content.id } })

    await this.prisma.content.update({
      where: { id: content.id },
      data: {
        sourceFile: file.originalname,
        sourceObjectKey: objectKey,
        outputManifest: null,
        processing: Prisma.DbNull,
      },
    })

    await this.tenantQuota.assertPipelineJobsBatchAllowed(t.id, [
      'ingest',
      'transcode',
      'package',
      'qc',
    ])

    const ingestJob = await this.prisma.pipelineJob.create({
      data: {
        tenantId: t.id,
        contentId: content.id,
        type: 'ingest',
        status: 'queued',
        progress: 0,
        inputUri,
        logs: [`Uploaded source to ${inputUri}`],
      },
    })

    // For local demo: enqueue next steps immediately (worker will process queued in order)
    await this.prisma.pipelineJob.createMany({
      data: [
        { tenantId: t.id, contentId: content.id, type: 'transcode', status: 'queued', progress: 0, inputUri, logs: ['Queued transcode'] },
        { tenantId: t.id, contentId: content.id, type: 'package', status: 'queued', progress: 0, inputUri, logs: ['Queued packaging'] },
        { tenantId: t.id, contentId: content.id, type: 'qc', status: 'queued', progress: 0, inputUri, logs: ['Queued QC'] },
      ],
    })

    return { ok: true, ingestJobId: ingestJob.id, inputUri }
  }
}

