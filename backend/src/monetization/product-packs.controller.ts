import { Body, Controller, Delete, Get, Param, Patch, Post, Put, Query } from '@nestjs/common'
import { RequirePermissions } from '../rbac/permissions'
import { DEFAULT_PLATFORMS, ProductPacksService, normalizePlatforms } from './product-packs.service'
import { z } from 'zod'

const PlatformSlot = z.object({
  enabled: z.boolean(),
  limit: z.number().int().min(0),
})

const PlatformsDto = z.object({
  atv: PlatformSlot.optional(),
  mobile: PlatformSlot.optional(),
  tablet: PlatformSlot.optional(),
  web: PlatformSlot.optional(),
})

const CreatePackDto = z.object({
  packType: z.string().min(1).optional(),
  name: z.string().min(1),
  details: z.string().optional(),
  concurrency: z.coerce.number().int().min(1).optional(),
  platforms: PlatformsDto.optional(),
  commissionStart: z.string().optional(),
  commissionEnd: z.string().optional(),
  price: z.string().optional(),
  quality: z.string().optional(),
  devices: z.string().optional(),
  access: z.string().optional(),
  adScenarioId: z.string().nullable().optional(),
})

const PatchPackDto = CreatePackDto.partial()

const EntitlementDto = z.object({
  allInclusive: z.boolean().optional(),
  partnerNames: z.array(z.string()).optional(),
  vodContentIds: z.array(z.string()).optional(),
  liveChannelIds: z.array(z.string()).optional(),
})

@Controller('/api/monetization/product-packs')
export class ProductPacksController {
  constructor(private readonly packs: ProductPacksService) {}

  @RequirePermissions('monetization_read')
  @Get()
  list(
    @Query('tenant') tenant = 'demo',
    @Query('packType') packType?: string,
    @Query('status') status?: string,
    @Query('title') title?: string,
  ) {
    return this.packs.list(tenant, { packType, status, title })
  }

  @RequirePermissions('monetization_read')
  @Get(':id')
  getOne(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.packs.getOne(tenant, id)
  }

  @RequirePermissions('monetization_write')
  @Post()
  create(@Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = CreatePackDto.parse(body)
    return this.packs.create(tenant, {
      ...dto,
      platforms: normalizePlatforms(dto.platforms ?? DEFAULT_PLATFORMS),
    })
  }

  @RequirePermissions('monetization_write')
  @Patch(':id')
  update(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    const dto = PatchPackDto.parse(body)
    return this.packs.update(tenant, id, {
      ...dto,
      platforms: dto.platforms ? normalizePlatforms(dto.platforms) : undefined,
    })
  }

  @RequirePermissions('monetization_write')
  @Post(':id/publish')
  publish(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.packs.setPublish(tenant, id, true)
  }

  @RequirePermissions('monetization_write')
  @Post(':id/unpublish')
  unpublish(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.packs.setPublish(tenant, id, false)
  }

  @RequirePermissions('monetization_write')
  @Put(':id/entitlement')
  upsertEntitlement(@Param('id') id: string, @Query('tenant') tenant = 'demo', @Body() body: unknown) {
    return this.packs.upsertEntitlement(tenant, id, EntitlementDto.parse(body))
  }

  @RequirePermissions('monetization_write')
  @Delete(':id')
  remove(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.packs.remove(tenant, id)
  }
}
