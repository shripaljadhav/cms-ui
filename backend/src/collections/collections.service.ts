import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { isPublishIntent } from '../content/publish-gate'
import { PrismaService } from '../prisma/prisma.service'

const SURFACES = new Set(['home', 'search', 'genre', 'live', 'detail', 'mobile', 'web'])
const RAIL_KINDS = new Set(['content', 'live_channels', 'mixed'])

@Injectable()
export class CollectionsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireTenant(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  private parseRailKind(raw: unknown): string {
    if (typeof raw === 'string' && RAIL_KINDS.has(raw)) return raw
    return 'content'
  }

  private parseAppMetadata(raw: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
    if (raw === undefined) return undefined
    if (raw === null) return Prisma.JsonNull
    if (typeof raw === 'object' && !Array.isArray(raw)) return raw as Prisma.InputJsonValue
    throw new BadRequestException('appMetadata must be a JSON object or null')
  }

  private parseItemMetadata(raw: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined {
    if (raw === undefined) return undefined
    if (raw === null) return Prisma.JsonNull
    if (typeof raw === 'object') return raw as Prisma.InputJsonValue
    throw new BadRequestException('metadata must be a JSON object or null')
  }

  async list(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) return []

    return this.prisma.collection.findMany({
      where: { tenantId: t.id },
      orderBy: { updatedAt: 'desc' },
      include: {
        _count: { select: { items: true, channelItems: true } },
      },
    })
  }

  async getById(tenantKey: string, id: string) {
    const t = await this.requireTenant(tenantKey)
    const row = await this.prisma.collection.findFirst({
      where: { id, tenantId: t.id },
      include: {
        _count: { select: { items: true, channelItems: true } },
        items: {
          orderBy: { position: 'asc' },
          include: { content: { select: { id: true, title: true, type: true, thumbnailKey: true } } },
        },
        channelItems: {
          orderBy: { position: 'asc' },
          include: {
            liveChannel: {
              select: { id: true, name: true, type: true, epgId: true, adBreak: true, status: true },
            },
          },
        },
      },
    })
    if (!row) throw new NotFoundException('Collection not found')
    return row
  }

  async create(
    tenantKey: string,
    body: {
      name: string
      description?: string | null
      surface?: string
      status?: string
      railKind?: string
      clientKey?: string | null
      appMetadata?: unknown
    },
  ) {
    const t = await this.requireTenant(tenantKey)
    const name = typeof body?.name === 'string' ? body.name.trim() : ''
    if (!name) throw new BadRequestException('name is required')
    const surface =
      typeof body?.surface === 'string' && SURFACES.has(body.surface) ? body.surface : 'home'
    const status = typeof body?.status === 'string' && body.status.trim() ? body.status.trim() : 'draft'
    const description =
      typeof body?.description === 'string' ? body.description.trim() || null : body?.description ?? null
    const railKind = this.parseRailKind(body?.railKind)
    const clientKey =
      typeof body?.clientKey === 'string' ? body.clientKey.trim() || null : body?.clientKey ?? null
    let appMeta: Prisma.InputJsonValue | typeof Prisma.JsonNull | undefined
    if ('appMetadata' in body) {
      appMeta = this.parseAppMetadata(body.appMetadata) ?? Prisma.JsonNull
    }

    try {
      return await this.prisma.collection.create({
        data: {
          tenantId: t.id,
          name,
          description,
          surface,
          status,
          railKind,
          clientKey: clientKey ?? null,
          ...(appMeta !== undefined ? { appMetadata: appMeta } : {}),
        },
        include: { _count: { select: { items: true, channelItems: true } } },
      })
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new ConflictException('A collection with this name already exists')
      }
      throw e
    }
  }

  async update(
    tenantKey: string,
    id: string,
    body: {
      name?: string
      description?: string | null
      surface?: string
      status?: string
      railKind?: string
      clientKey?: string | null
      appMetadata?: unknown
    },
  ) {
    const t = await this.requireTenant(tenantKey)
    const existing = await this.prisma.collection.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Collection not found')

    const patch: Record<string, unknown> = {}
    if (typeof body?.name === 'string') {
      const name = body.name.trim()
      if (!name) throw new BadRequestException('name cannot be empty')
      patch.name = name
    }
    if ('description' in body) {
      patch.description =
        typeof body.description === 'string' ? body.description.trim() || null : body.description ?? null
    }
    if (typeof body?.surface === 'string') {
      if (!SURFACES.has(body.surface)) throw new BadRequestException('Invalid surface')
      patch.surface = body.surface
    }
    if (typeof body?.status === 'string' && body.status.trim()) {
      patch.status = body.status.trim()
    }
    if (typeof body?.railKind === 'string') {
      if (!RAIL_KINDS.has(body.railKind)) throw new BadRequestException('Invalid railKind')
      patch.railKind = body.railKind
    }
    if ('clientKey' in body) {
      patch.clientKey = typeof body.clientKey === 'string' ? body.clientKey.trim() || null : null
    }
    if ('appMetadata' in body) {
      patch.appMetadata = this.parseAppMetadata(body.appMetadata) ?? Prisma.JsonNull
    }

    if (Object.keys(patch).length === 0) {
      return this.prisma.collection.findFirst({
        where: { id, tenantId: t.id },
        include: { _count: { select: { items: true, channelItems: true } } },
      })
    }

    try {
      return await this.prisma.collection.update({
        where: { id },
        data: patch,
        include: { _count: { select: { items: true, channelItems: true } } },
      })
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new ConflictException('A collection with this name already exists')
      }
      throw e
    }
  }

  private assertAllowsContent(railKind: string) {
    if (railKind === 'live_channels') {
      throw new BadRequestException('This rail is live-channel only; add channels under Channel lineup, or change rail type to Mixed / VOD titles.')
    }
  }

  private assertAllowsChannels(railKind: string) {
    if (railKind === 'content') {
      throw new BadRequestException('This rail is VOD-only; add titles below, or change rail type to Live channels / Mixed.')
    }
  }

  /** Rails served to apps should only reference publish-ready catalog rows. */
  private isServedRailStatus(status: string | null | undefined): boolean {
    const s = String(status ?? '').trim().toLowerCase()
    return s === 'live' || s === 'active'
  }

  private assertPublishedForServedRail(collection: { status: string }, content: { publishingStatus: string | null }) {
    if (!this.isServedRailStatus(collection.status)) return
    if (isPublishIntent(content.publishingStatus ?? '')) return
    throw new BadRequestException(
      'Only published titles can be placed on a live merchandising rail. Publish the title first, or set the rail status to draft.',
    )
  }

  private assertActiveChannelForServedRail(collection: { status: string }, channel: { status: string | null }) {
    if (!this.isServedRailStatus(collection.status)) return
    if (String(channel.status ?? '').trim().toLowerCase() === 'active') return
    throw new BadRequestException(
      'Only active live channels can be placed on a live merchandising rail. Activate the channel or set the rail status to draft.',
    )
  }

  async addItem(tenantKey: string, collectionId: string, body: { contentId: string; position?: number }) {
    const t = await this.requireTenant(tenantKey)
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!collection) throw new NotFoundException('Collection not found')
    this.assertAllowsContent(collection.railKind)

    const contentId = typeof body?.contentId === 'string' ? body.contentId.trim() : ''
    if (!contentId) throw new BadRequestException('contentId is required')

    const content = await this.prisma.content.findFirst({
      where: { id: contentId, tenantId: t.id },
    })
    if (!content) throw new NotFoundException('Content not found')
    this.assertPublishedForServedRail(collection, content)

    let position = typeof body?.position === 'number' && Number.isFinite(body.position) ? body.position : 0
    if (position < 0) position = 0

    try {
      return await this.prisma.contentCollection.create({
        data: { collectionId, contentId, position },
        include: { content: { select: { id: true, title: true } } },
      })
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new ConflictException('This title is already in the collection')
      }
      throw e
    }
  }

  async patchContentItem(
    tenantKey: string,
    collectionId: string,
    itemId: string,
    body: { metadata?: unknown },
  ) {
    const t = await this.requireTenant(tenantKey)
    const link = await this.prisma.contentCollection.findFirst({
      where: { id: itemId, collection: { id: collectionId, tenantId: t.id } },
    })
    if (!link) throw new NotFoundException('Collection item not found')
    if (!('metadata' in body)) throw new BadRequestException('metadata is required')
    return this.prisma.contentCollection.update({
      where: { id: itemId },
      data: { metadata: this.parseItemMetadata(body.metadata) ?? Prisma.JsonNull },
      include: { content: { select: { id: true, title: true } } },
    })
  }

  async removeItem(tenantKey: string, collectionId: string, itemId: string) {
    const t = await this.requireTenant(tenantKey)
    const link = await this.prisma.contentCollection.findFirst({
      where: { id: itemId, collection: { id: collectionId, tenantId: t.id } },
    })
    if (!link) throw new NotFoundException('Collection item not found')
    await this.prisma.contentCollection.delete({ where: { id: itemId } })
    return { ok: true }
  }

  async reorderItems(tenantKey: string, collectionId: string, itemIds: string[]) {
    const t = await this.requireTenant(tenantKey)
    const col = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!col) throw new NotFoundException('Collection not found')

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      throw new BadRequestException('itemIds must be a non-empty array')
    }
    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException('itemIds must be unique')
    }

    const links = await this.prisma.contentCollection.findMany({
      where: { collectionId },
      select: { id: true },
    })
    if (links.length !== itemIds.length) {
      throw new BadRequestException('itemIds must list every item in the collection exactly once')
    }
    const allowed = new Set(links.map((l) => l.id))
    for (const id of itemIds) {
      if (!allowed.has(id)) throw new BadRequestException('Invalid collection item id')
    }

    await this.prisma.$transaction(
      itemIds.map((itemId, position) =>
        this.prisma.contentCollection.update({
          where: { id: itemId },
          data: { position },
        }),
      ),
    )

    return this.getById(tenantKey, collectionId)
  }

  async addChannelItem(
    tenantKey: string,
    collectionId: string,
    body: { liveChannelId: string; position?: number; metadata?: unknown },
  ) {
    const t = await this.requireTenant(tenantKey)
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!collection) throw new NotFoundException('Collection not found')
    this.assertAllowsChannels(collection.railKind)

    const liveChannelId = typeof body?.liveChannelId === 'string' ? body.liveChannelId.trim() : ''
    if (!liveChannelId) throw new BadRequestException('liveChannelId is required')

    const ch = await this.prisma.liveChannel.findFirst({
      where: { id: liveChannelId, tenantId: t.id },
    })
    if (!ch) throw new NotFoundException('Live channel not found')
    this.assertActiveChannelForServedRail(collection, ch)

    let position = typeof body?.position === 'number' && Number.isFinite(body.position) ? body.position : 0
    if (position < 0) position = 0

    const meta = this.parseItemMetadata(body?.metadata)

    try {
      return await this.prisma.collectionLiveChannelItem.create({
        data: {
          collectionId,
          liveChannelId,
          position,
          ...(meta !== undefined ? { metadata: meta } : {}),
        },
        include: {
          liveChannel: {
            select: { id: true, name: true, type: true, epgId: true, adBreak: true, status: true },
          },
        },
      })
    } catch (e: any) {
      if (e?.code === 'P2002') {
        throw new ConflictException('This channel is already on the rail')
      }
      throw e
    }
  }

  async patchChannelItem(
    tenantKey: string,
    collectionId: string,
    itemId: string,
    body: { metadata?: unknown },
  ) {
    const t = await this.requireTenant(tenantKey)
    const link = await this.prisma.collectionLiveChannelItem.findFirst({
      where: { id: itemId, collection: { id: collectionId, tenantId: t.id } },
    })
    if (!link) throw new NotFoundException('Channel rail item not found')
    if (!('metadata' in body)) throw new BadRequestException('metadata is required')
    return this.prisma.collectionLiveChannelItem.update({
      where: { id: itemId },
      data: { metadata: this.parseItemMetadata(body.metadata) ?? Prisma.JsonNull },
      include: {
        liveChannel: {
          select: { id: true, name: true, type: true, epgId: true, adBreak: true, status: true },
        },
      },
    })
  }

  async removeChannelItem(tenantKey: string, collectionId: string, itemId: string) {
    const t = await this.requireTenant(tenantKey)
    const link = await this.prisma.collectionLiveChannelItem.findFirst({
      where: { id: itemId, collection: { id: collectionId, tenantId: t.id } },
    })
    if (!link) throw new NotFoundException('Channel rail item not found')
    await this.prisma.collectionLiveChannelItem.delete({ where: { id: itemId } })
    return { ok: true }
  }

  async reorderChannelItems(tenantKey: string, collectionId: string, itemIds: string[]) {
    const t = await this.requireTenant(tenantKey)
    const col = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!col) throw new NotFoundException('Collection not found')

    if (!Array.isArray(itemIds) || itemIds.length === 0) {
      throw new BadRequestException('itemIds must be a non-empty array')
    }
    if (new Set(itemIds).size !== itemIds.length) {
      throw new BadRequestException('itemIds must be unique')
    }

    const links = await this.prisma.collectionLiveChannelItem.findMany({
      where: { collectionId },
      select: { id: true },
    })
    if (links.length !== itemIds.length) {
      throw new BadRequestException('itemIds must list every channel slot on this rail exactly once')
    }
    const allowed = new Set(links.map((l) => l.id))
    for (const id of itemIds) {
      if (!allowed.has(id)) throw new BadRequestException('Invalid channel rail item id')
    }

    await this.prisma.$transaction(
      itemIds.map((itemId, position) =>
        this.prisma.collectionLiveChannelItem.update({
          where: { id: itemId },
          data: { position },
        }),
      ),
    )

    return this.getById(tenantKey, collectionId)
  }

  async bulkAddItems(tenantKey: string, collectionId: string, contentIds: string[]) {
    const t = await this.requireTenant(tenantKey)
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!collection) throw new NotFoundException('Collection not found')
    this.assertAllowsContent(collection.railKind)

    const ids = [...new Set(contentIds.map((id) => String(id).trim()).filter(Boolean))]
    if (ids.length > 2000) {
      throw new BadRequestException('At most 2000 content ids per request')
    }

    if (ids.length === 0) {
      return {
        added: 0,
        skipped: 0,
        errors: [] as { contentId: string; message: string }[],
        collection: await this.getById(tenantKey, collectionId),
      }
    }

    const detail = await this.getById(tenantKey, collectionId)
    const existing = new Set((detail.items ?? []).map((i) => i.contentId))
    let maxPos = 0
    for (const it of detail.items ?? []) {
      maxPos = Math.max(maxPos, it.position ?? 0)
    }
    let nextPos = (detail.items?.length ?? 0) > 0 ? maxPos + 1 : 0

    const errors: { contentId: string; message: string }[] = []
    let added = 0
    let skipped = 0

    for (const contentId of ids) {
      if (existing.has(contentId)) {
        skipped++
        continue
      }
      const content = await this.prisma.content.findFirst({
        where: { id: contentId, tenantId: t.id },
      })
      if (!content) {
        errors.push({ contentId, message: 'Content not found' })
        continue
      }
      if (this.isServedRailStatus(collection.status) && !isPublishIntent(content.publishingStatus ?? '')) {
        errors.push({ contentId, message: 'Title must be published before adding to a live rail' })
        continue
      }
      try {
        await this.prisma.contentCollection.create({
          data: { collectionId, contentId, position: nextPos },
        })
        nextPos += 1
        existing.add(contentId)
        added++
      } catch (e: any) {
        if (e?.code === 'P2002') {
          skipped++
          existing.add(contentId)
        } else {
          throw e
        }
      }
    }

    return {
      added,
      skipped,
      errors,
      collection: await this.getById(tenantKey, collectionId),
    }
  }

  async bulkAddChannelItems(tenantKey: string, collectionId: string, liveChannelIds: string[]) {
    const t = await this.requireTenant(tenantKey)
    const collection = await this.prisma.collection.findFirst({
      where: { id: collectionId, tenantId: t.id },
    })
    if (!collection) throw new NotFoundException('Collection not found')
    this.assertAllowsChannels(collection.railKind)

    const ids = [...new Set(liveChannelIds.map((id) => String(id).trim()).filter(Boolean))]
    if (ids.length > 500) {
      throw new BadRequestException('At most 500 live channel ids per request')
    }

    if (ids.length === 0) {
      return {
        added: 0,
        skipped: 0,
        errors: [] as { liveChannelId: string; message: string }[],
        collection: await this.getById(tenantKey, collectionId),
      }
    }

    const detail = await this.getById(tenantKey, collectionId)
    const existing = new Set((detail.channelItems ?? []).map((i) => i.liveChannelId))
    let maxPos = 0
    for (const it of detail.channelItems ?? []) {
      maxPos = Math.max(maxPos, it.position ?? 0)
    }
    let nextPos = (detail.channelItems?.length ?? 0) > 0 ? maxPos + 1 : 0

    const errors: { liveChannelId: string; message: string }[] = []
    let added = 0
    let skipped = 0

    for (const liveChannelId of ids) {
      if (existing.has(liveChannelId)) {
        skipped++
        continue
      }
      const ch = await this.prisma.liveChannel.findFirst({
        where: { id: liveChannelId, tenantId: t.id },
      })
      if (!ch) {
        errors.push({ liveChannelId, message: 'Live channel not found' })
        continue
      }
      if (this.isServedRailStatus(collection.status) && String(ch.status ?? '').trim().toLowerCase() !== 'active') {
        errors.push({ liveChannelId, message: 'Channel must be active before adding to a live rail' })
        continue
      }
      try {
        await this.prisma.collectionLiveChannelItem.create({
          data: { collectionId, liveChannelId, position: nextPos },
        })
        nextPos += 1
        existing.add(liveChannelId)
        added++
      } catch (e: any) {
        if (e?.code === 'P2002') {
          skipped++
          existing.add(liveChannelId)
        } else {
          throw e
        }
      }
    }

    return {
      added,
      skipped,
      errors,
      collection: await this.getById(tenantKey, collectionId),
    }
  }

  async deleteCollection(tenantKey: string, id: string) {
    const t = await this.requireTenant(tenantKey)
    const existing = await this.prisma.collection.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Collection not found')
    await this.prisma.collection.delete({ where: { id } })
    return { ok: true }
  }

  private async pickDuplicateCollectionName(tenantId: string, baseName: string) {
    const rows = await this.prisma.collection.findMany({
      where: { tenantId },
      select: { name: true },
    })
    const taken = new Set(rows.map((r) => r.name))
    let candidate = `${baseName} (copy)`
    if (!taken.has(candidate)) return candidate
    let n = 2
    while (taken.has(`${baseName} (copy ${n})`)) n += 1
    return `${baseName} (copy ${n})`
  }

  async duplicate(tenantKey: string, id: string) {
    const t = await this.requireTenant(tenantKey)
    const full = await this.getById(tenantKey, id)
    const name = await this.pickDuplicateCollectionName(t.id, full.name)

    return this.prisma.collection.create({
      data: {
        tenantId: t.id,
        name,
        description: full.description ?? null,
        surface: full.surface,
        railKind: full.railKind,
        clientKey: full.clientKey ?? null,
        appMetadata: full.appMetadata === null ? Prisma.JsonNull : (full.appMetadata as Prisma.InputJsonValue),
        status: 'draft',
        items: {
          create: (full.items ?? []).map((i) => ({
            contentId: i.contentId,
            position: i.position ?? 0,
            metadata: i.metadata === null || i.metadata === undefined ? undefined : (i.metadata as Prisma.InputJsonValue),
          })),
        },
        channelItems: {
          create: (full.channelItems ?? []).map((i) => ({
            liveChannelId: i.liveChannelId,
            position: i.position ?? 0,
            metadata: i.metadata === null || i.metadata === undefined ? undefined : (i.metadata as Prisma.InputJsonValue),
          })),
        },
      },
      include: { _count: { select: { items: true, channelItems: true } } },
    })
  }
}
