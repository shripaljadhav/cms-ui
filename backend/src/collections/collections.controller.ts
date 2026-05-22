import { Body, Controller, Delete, Get, Param, Patch, Post, Query } from '@nestjs/common'
import { CollectionsService } from './collections.service'
import { RequirePermissions } from '../rbac/permissions'

@Controller('/api/collections')
export class CollectionsController {
  constructor(private readonly collections: CollectionsService) {}

  @RequirePermissions('content_read')
  @Get()
  async list(@Query('tenant') tenant = 'demo') {
    return this.collections.list(tenant)
  }

  @RequirePermissions('content_read')
  @Get(':id')
  async getById(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.collections.getById(tenant, id)
  }

  @RequirePermissions('content_write')
  @Post()
  async create(@Query('tenant') tenant = 'demo', @Body() body: Record<string, unknown>) {
    return this.collections.create(tenant, {
      name: typeof body?.name === 'string' ? body.name : '',
      description: body?.description as string | null | undefined,
      surface: typeof body?.surface === 'string' ? body.surface : undefined,
      status: typeof body?.status === 'string' ? body.status : undefined,
      railKind: typeof body?.railKind === 'string' ? body.railKind : undefined,
      clientKey: 'clientKey' in body ? (body.clientKey as string | null | undefined) : undefined,
      appMetadata: 'appMetadata' in body ? body.appMetadata : undefined,
    })
  }

  @RequirePermissions('content_write')
  @Patch(':id')
  async patch(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    return this.collections.update(tenant, id, {
      name: typeof body?.name === 'string' ? body.name : undefined,
      description: 'description' in body ? (body.description as string | null | undefined) : undefined,
      surface: typeof body?.surface === 'string' ? body.surface : undefined,
      status: typeof body?.status === 'string' ? body.status : undefined,
      railKind: typeof body?.railKind === 'string' ? body.railKind : undefined,
      clientKey: 'clientKey' in body ? (body.clientKey as string | null | undefined) : undefined,
      appMetadata: 'appMetadata' in body ? body.appMetadata : undefined,
    })
  }

  @RequirePermissions('content_write')
  @Post(':id/duplicate')
  async duplicate(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.collections.duplicate(tenant, id)
  }

  @RequirePermissions('content_write')
  @Delete(':id')
  async remove(@Param('id') id: string, @Query('tenant') tenant = 'demo') {
    return this.collections.deleteCollection(tenant, id)
  }

  @RequirePermissions('content_write')
  @Post(':id/items/bulk')
  async bulkAddItems(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    const raw = body?.contentIds
    const contentIds = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
    return this.collections.bulkAddItems(tenant, id, contentIds)
  }

  @RequirePermissions('content_write')
  @Post(':id/items')
  async addItem(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    return this.collections.addItem(tenant, id, {
      contentId: typeof body?.contentId === 'string' ? body.contentId : '',
      position: typeof body?.position === 'number' ? body.position : undefined,
    })
  }

  @RequirePermissions('content_write')
  @Patch(':id/items/reorder')
  async reorderItems(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    const raw = body?.itemIds
    const itemIds = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
    return this.collections.reorderItems(tenant, id, itemIds)
  }

  @RequirePermissions('content_write')
  @Patch(':id/items/:itemId')
  async patchContentItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    return this.collections.patchContentItem(tenant, id, itemId, { metadata: body?.metadata })
  }

  @RequirePermissions('content_write')
  @Post(':id/channel-items/bulk')
  async bulkAddChannelItems(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    const raw = body?.liveChannelIds
    const liveChannelIds = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
    return this.collections.bulkAddChannelItems(tenant, id, liveChannelIds)
  }

  @RequirePermissions('content_write')
  @Post(':id/channel-items')
  async addChannelItem(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    return this.collections.addChannelItem(tenant, id, {
      liveChannelId: typeof body?.liveChannelId === 'string' ? body.liveChannelId : '',
      position: typeof body?.position === 'number' ? body.position : undefined,
      metadata: body?.metadata,
    })
  }

  @RequirePermissions('content_write')
  @Patch(':id/channel-items/reorder')
  async reorderChannelItems(
    @Param('id') id: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    const raw = body?.itemIds
    const itemIds = Array.isArray(raw) ? raw.filter((x): x is string => typeof x === 'string') : []
    return this.collections.reorderChannelItems(tenant, id, itemIds)
  }

  @RequirePermissions('content_write')
  @Patch(':id/channel-items/:itemId')
  async patchChannelItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Query('tenant') tenant = 'demo',
    @Body() body: Record<string, unknown>,
  ) {
    return this.collections.patchChannelItem(tenant, id, itemId, { metadata: body?.metadata })
  }

  @RequirePermissions('content_write')
  @Delete(':id/channel-items/:itemId')
  async removeChannelItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Query('tenant') tenant = 'demo',
  ) {
    return this.collections.removeChannelItem(tenant, id, itemId)
  }

  @RequirePermissions('content_write')
  @Delete(':id/items/:itemId')
  async removeItem(
    @Param('id') id: string,
    @Param('itemId') itemId: string,
    @Query('tenant') tenant = 'demo',
  ) {
    return this.collections.removeItem(tenant, id, itemId)
  }
}
