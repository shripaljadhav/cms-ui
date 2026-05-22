import { DeleteObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3'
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
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common'
import { FileInterceptor } from '@nestjs/platform-express'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'
import { createS3Client } from '../storage/s3.client'
import { z } from 'zod'
import { getOrCreateTenantAdPolicy, loadAdPolicyContext } from '../ads/ad-policy-context'

const AD_CREATIVE_MAX_BYTES = 500 * 1024 * 1024

const CreateCouponDto = z.object({
  code: z.string().min(2),
  type: z.string().min(1),
  value: z.string().min(1),
  cap: z.string().min(1),
  redeemed: z.string().min(1).default('0'),
  expires: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchCouponDto = CreateCouponDto.partial()

const CreatePlanDto = z.object({
  name: z.string().min(1),
  price: z.string().min(1),
  quality: z.string().min(1),
  devices: z.string().min(1),
  access: z.string().min(1),
  status: z.string().min(1).default('Active'),
  featured: z.boolean().optional().default(false),
})

const PatchPlanDto = CreatePlanDto.partial()

const CreateTaxRailDto = z.object({
  region: z.string().min(1),
  provider: z.string().min(1),
  rate: z.string().min(1),
  invoice: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchTaxRailDto = CreateTaxRailDto.partial()

const CreateFastChannelDto = z.object({
  name: z.string().min(1),
  epgSlots: z.string().min(1),
  fillRate: z.string().min(1),
  ssp: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchFastChannelDto = CreateFastChannelDto.partial()

const CreateSsaiConfigDto = z.object({
  property: z.string().min(1),
  adServer: z.string().min(1),
  breakStyle: z.string().min(1),
  beacon: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchSsaiConfigDto = CreateSsaiConfigDto.partial()

const CreateAdScenarioDto = z.object({
  title: z.string().min(1),
  coverage: z.string().min(1),
  behavior: z.string().min(1),
  status: z.string().min(1).default('Active'),
  /** May include {{contentId}}, {{offsetSec}}, {{breakType}} — not always a valid URL until substituted. */
  vastEndpointTemplate: z.string().min(1).optional().nullable(),
})

const PatchAdScenarioDto = CreateAdScenarioDto.partial()

const CreateTargetingKeyDto = z.object({
  key: z.string().min(1),
  value: z.string().min(1),
  scope: z.string().min(1),
})

const PatchTargetingKeyDto = CreateTargetingKeyDto.partial()

const CreateGenreBlacklistDto = z.object({
  genre: z.string().min(1),
})

const PatchGenreBlacklistDto = CreateGenreBlacklistDto.partial()

const PatchTenantAdPolicyDto = z.object({
  adsEnabled: z.boolean().optional(),
  defaultPreRoll: z.boolean().optional(),
  defaultMidRoll: z.boolean().optional(),
  defaultPostRoll: z.boolean().optional(),
  defaultMidRollTimestamps: z.string().min(1).optional(),
  defaultScenarioId: z.string().nullable().optional(),
  genreBlacklistEnforced: z.boolean().optional(),
  vastVersion: z.string().min(1).optional(),
})

const CreateEntitlementRuleDto = z.object({
  plan: z.string().min(1),
  regions: z.string().min(1),
  devices: z.string().min(1),
  access: z.string().min(1),
})

const PatchEntitlementRuleDto = CreateEntitlementRuleDto.partial()

const CreatePaymentRailDto = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  status: z.string().min(1).default('Active'),
})

const PatchPaymentRailDto = CreatePaymentRailDto.partial()

@Controller('/api/monetization')
export class MonetizationController {
  private readonly s3 = createS3Client()

  constructor(private readonly prisma: PrismaService) {}

  private async tenantRow(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  @RequirePermissions('monetization_read')
  @Get('/exports/billing-summary')
  async exportBillingSummary(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const [plans, entitlements, paymentRails] = await Promise.all([
      this.prisma.subscriptionPlan.findMany({ where: { tenantId: t.id }, orderBy: { name: 'asc' } }),
      this.prisma.entitlementRule.findMany({ where: { tenantId: t.id }, orderBy: { plan: 'asc' } }),
      this.prisma.paymentRail.findMany({ where: { tenantId: t.id }, orderBy: { title: 'asc' } }),
    ])
    return {
      tenantKey: tenant,
      generatedAt: new Date().toISOString(),
      plans,
      entitlements,
      paymentRails,
    }
  }

  @RequirePermissions('monetization_read')
  @Get('/exports/tax-rails')
  async exportTaxRails(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const taxRails = await this.prisma.taxRail.findMany({
      where: { tenantId: t.id },
      orderBy: { region: 'asc' },
    })
    const sampleInvoice = {
      tenantKey: tenant,
      generatedAt: new Date().toISOString(),
      lines: taxRails.map((r) => ({
        region: r.region,
        taxAuthority: r.provider,
        rateSummary: r.rate,
        invoiceTemplate: r.invoice,
        status: r.status,
      })),
      footerNote: 'Sample structural export for finance review — not a legal invoice.',
    }
    return { taxRails, sampleInvoice }
  }

  @RequirePermissions('monetization_read')
  @Get('/plans')
  async plans(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.subscriptionPlan.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/plans')
  async createPlan(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreatePlanDto.parse(body)
    if (dto.featured === true) {
      await this.prisma.subscriptionPlan.updateMany({ where: { tenantId: t.id }, data: { featured: false } })
    }
    return this.prisma.subscriptionPlan.create({
      data: { tenantId: t.id, ...dto },
    })
  }

  @RequirePermissions('monetization_write')
  @Patch('/plans/:id')
  async patchPlan(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.subscriptionPlan.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Plan not found')
    const dto = PatchPlanDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    if (dto.featured === true) {
      await this.prisma.subscriptionPlan.updateMany({
        where: { tenantId: t.id, NOT: { id } },
        data: { featured: false },
      })
    }
    return this.prisma.subscriptionPlan.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/plans/:id')
  async deletePlan(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.subscriptionPlan.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Plan not found')
    await this.prisma.subscriptionPlan.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/entitlements')
  async entitlements(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.entitlementRule.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/entitlements')
  async createEntitlement(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateEntitlementRuleDto.parse(body)
    return this.prisma.entitlementRule.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/entitlements/:id')
  async patchEntitlement(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.entitlementRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Entitlement rule not found')
    const dto = PatchEntitlementRuleDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.entitlementRule.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/entitlements/:id')
  async deleteEntitlement(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.entitlementRule.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Entitlement rule not found')
    await this.prisma.entitlementRule.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/payment-rails')
  async paymentRails(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.paymentRail.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/payment-rails')
  async createPaymentRail(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreatePaymentRailDto.parse(body)
    return this.prisma.paymentRail.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/payment-rails/:id')
  async patchPaymentRail(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.paymentRail.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Payment rail not found')
    const dto = PatchPaymentRailDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.paymentRail.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/payment-rails/:id')
  async deletePaymentRail(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.paymentRail.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Payment rail not found')
    await this.prisma.paymentRail.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/coupons')
  async coupons(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.coupon.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/coupons')
  async createCoupon(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateCouponDto.parse(body)
    return this.prisma.coupon.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/coupons/:id')
  async patchCoupon(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.coupon.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Coupon not found')
    const dto = PatchCouponDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.coupon.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/coupons/:id')
  async deleteCoupon(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.coupon.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Coupon not found')
    await this.prisma.coupon.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/tax-rails')
  async taxRails(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.taxRail.findMany({ where: { tenantId: t.id }, orderBy: { region: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/tax-rails')
  async createTaxRail(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateTaxRailDto.parse(body)
    return this.prisma.taxRail.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/tax-rails/:id')
  async patchTaxRail(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.taxRail.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Tax rail not found')
    const dto = PatchTaxRailDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.taxRail.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/tax-rails/:id')
  async deleteTaxRail(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.taxRail.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Tax rail not found')
    await this.prisma.taxRail.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/fast')
  async fast(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.fastChannel.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/fast')
  async createFastChannel(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateFastChannelDto.parse(body)
    return this.prisma.fastChannel.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/fast/:id')
  async patchFastChannel(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.fastChannel.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('FAST channel not found')
    const dto = PatchFastChannelDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.fastChannel.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/fast/:id')
  async deleteFastChannel(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.fastChannel.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('FAST channel not found')
    await this.prisma.fastChannel.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/ssai')
  async ssai(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.ssaiConfig.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/ssai')
  async createSsaiConfig(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateSsaiConfigDto.parse(body)
    return this.prisma.ssaiConfig.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/ssai/:id')
  async patchSsaiConfig(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.ssaiConfig.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('SSAI configuration not found')
    const dto = PatchSsaiConfigDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.ssaiConfig.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/ssai/:id')
  async deleteSsaiConfig(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.ssaiConfig.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('SSAI configuration not found')
    await this.prisma.ssaiConfig.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/ads/policy')
  async getAdPolicy(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const row = await getOrCreateTenantAdPolicy(this.prisma, t.id)
    const ctx = await loadAdPolicyContext(this.prisma, t.id)
    return {
      ...row,
      adServerLabel: ctx.primarySsai?.adServer ?? null,
      adServerStatus: ctx.primarySsai?.status ?? 'Not configured',
      ssaiProperty: ctx.primarySsai?.property ?? null,
      ssaiBreakStyle: ctx.primarySsai?.breakStyle ?? null,
    }
  }

  @RequirePermissions('monetization_write')
  @Patch('/ads/policy')
  async patchAdPolicy(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = PatchTenantAdPolicyDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    if (dto.defaultScenarioId) {
      const scenario = await this.prisma.adScenario.findFirst({
        where: { id: dto.defaultScenarioId, tenantId: t.id },
      })
      if (!scenario) throw new BadRequestException('Default ad scenario not found for this tenant')
    }
    await getOrCreateTenantAdPolicy(this.prisma, t.id)
    const updated = await this.prisma.tenantAdPolicy.update({
      where: { tenantId: t.id },
      data: dto,
    })
    const ctx = await loadAdPolicyContext(this.prisma, t.id)
    return {
      ...updated,
      adServerLabel: ctx.primarySsai?.adServer ?? null,
      adServerStatus: ctx.primarySsai?.status ?? 'Not configured',
      ssaiProperty: ctx.primarySsai?.property ?? null,
      ssaiBreakStyle: ctx.primarySsai?.breakStyle ?? null,
    }
  }

  @RequirePermissions('monetization_read')
  @Get('/ads/scenarios')
  async adScenarios(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.adScenario.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/ads/scenarios')
  async createAdScenario(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateAdScenarioDto.parse(body)
    return this.prisma.adScenario.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/ads/scenarios/:id')
  async patchAdScenario(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.adScenario.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Ad scenario not found')
    const dto = PatchAdScenarioDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.adScenario.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/ads/scenarios/:id')
  async deleteAdScenario(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.adScenario.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Ad scenario not found')
    await this.prisma.adScenario.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/ads/creatives')
  async listAdCreatives(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.adCreative.findMany({
      where: { tenantId: t.id },
      orderBy: { createdAt: 'desc' },
    })
  }

  @RequirePermissions('monetization_write')
  @Post('/ads/creatives/upload')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: AD_CREATIVE_MAX_BYTES } }))
  async uploadAdCreative(
    @Query('tenant') tenant = 'demo',
    @Query('name') name: string | undefined,
    @UploadedFile() file?: any,
  ) {
    const t = await this.tenantRow(tenant)
    if (!file?.buffer) throw new BadRequestException('Missing file')
    const bucket = process.env.S3_BUCKET ?? 'ottcms'
    const safeName = (name?.trim() || file.originalname || 'creative.mp4').replace(/[^\w.\-]/g, '_')
    const objectKey = `${tenant}/ads/creatives/${Date.now()}-${safeName}`
    await this.s3.send(
      new PutObjectCommand({
        Bucket: bucket,
        Key: objectKey,
        Body: file.buffer,
        ContentType: file.mimetype || 'video/mp4',
      }),
    )
    return this.prisma.adCreative.create({
      data: {
        tenantId: t.id,
        name: name?.trim() || file.originalname || 'Custom ad',
        objectKey,
        mimeType: file.mimetype ?? null,
      },
    })
  }

  @RequirePermissions('monetization_write')
  @Delete('/ads/creatives/:id')
  async deleteAdCreative(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const row = await this.prisma.adCreative.findFirst({ where: { id, tenantId: t.id } })
    if (!row) throw new NotFoundException('Ad creative not found')
    const bucket = process.env.S3_BUCKET ?? 'ottcms'
    try {
      await this.s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: row.objectKey }))
    } catch {
      /* object may already be gone */
    }
    await this.prisma.adCreative.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/ads/targeting-keys')
  async targetingKeys(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.targetingKey.findMany({ where: { tenantId: t.id }, orderBy: { createdAt: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/ads/targeting-keys')
  async createTargetingKey(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateTargetingKeyDto.parse(body)
    return this.prisma.targetingKey.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/ads/targeting-keys/:id')
  async patchTargetingKey(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.targetingKey.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Targeting key not found')
    const dto = PatchTargetingKeyDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.targetingKey.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/ads/targeting-keys/:id')
  async deleteTargetingKey(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.targetingKey.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Targeting key not found')
    await this.prisma.targetingKey.delete({ where: { id } })
    return { ok: true }
  }

  @RequirePermissions('monetization_read')
  @Get('/ads/genre-blacklist')
  async genreBlacklist(@Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    return this.prisma.genreBlacklistItem.findMany({ where: { tenantId: t.id }, orderBy: { genre: 'asc' } })
  }

  @RequirePermissions('monetization_write')
  @Post('/ads/genre-blacklist')
  async createGenreBlacklistItem(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const dto = CreateGenreBlacklistDto.parse(body)
    return this.prisma.genreBlacklistItem.create({ data: { tenantId: t.id, ...dto } })
  }

  @RequirePermissions('monetization_write')
  @Patch('/ads/genre-blacklist/:id')
  async patchGenreBlacklistItem(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.genreBlacklistItem.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Genre blacklist entry not found')
    const dto = PatchGenreBlacklistDto.parse(body)
    if (Object.keys(dto).length === 0) throw new BadRequestException('At least one field is required')
    return this.prisma.genreBlacklistItem.update({ where: { id }, data: dto })
  }

  @RequirePermissions('monetization_write')
  @Delete('/ads/genre-blacklist/:id')
  async deleteGenreBlacklistItem(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    const t = await this.tenantRow(tenant)
    const existing = await this.prisma.genreBlacklistItem.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Genre blacklist entry not found')
    await this.prisma.genreBlacklistItem.delete({ where: { id } })
    return { ok: true }
  }
}

