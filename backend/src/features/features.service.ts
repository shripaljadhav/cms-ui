import { Injectable } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

@Injectable()
export class FeaturesService {
  constructor(private readonly prisma: PrismaService) {}

  async rowsForKey(key: string, tenantKey: string): Promise<unknown[]> {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) return []

    switch (key) {
      case 'taxonomyTags':
        return this.taxonomyTags(t.id)
      case 'localeMatrix':
        return this.localeMatrix(t.id)
      case 'bundlesOffers':
        return this.bundlesOffers(t.id)
      case 'regionalCompliance':
        return this.regionalCompliance(t.id)
      default:
        return []
    }
  }

  private async taxonomyTags(tenantId: string) {
    const tags = await this.prisma.tag.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    })
    return Promise.all(
      tags.map(async (tag) => {
        const usage = await this.prisma.content.count({
          where: { tenantId, tags: { has: tag.name } },
        })
        return {
          name: tag.name,
          type: tag.category,
          usage,
          curated: tag.curated,
        }
      }),
    )
  }

  private async localeMatrix(tenantId: string) {
    const grouped = await this.prisma.localeVariant.groupBy({
      by: ['locale'],
      where: { tenantId },
      _count: { _all: true },
    })
    const rows: Array<{
      locale: string
      titles: string
      subtitles: string
      artwork: string
      status: string
    }> = []
    for (const g of grouped) {
      const locale = g.locale
      const total = g._count._all
      const titleReady = await this.prisma.localeVariant.count({
        where: { tenantId, locale, title: { not: null } },
      })
      const subReady = await this.prisma.localeVariant.count({
        where: { tenantId, locale, subtitleStatus: 'ready' },
      })
      const artReady = await this.prisma.localeVariant.count({
        where: { tenantId, locale, audioStatus: 'ready' },
      })
      const status = titleReady === total && subReady === total ? 'Complete' : 'Review'
      rows.push({
        locale,
        titles: `${titleReady}/${total}`,
        subtitles: `${subReady}/${total}`,
        artwork: `${artReady}/${total}`,
        status,
      })
    }
    rows.sort((a, b) => a.locale.localeCompare(b.locale))
    return rows
  }

  private async bundlesOffers(tenantId: string) {
    const cols = await this.prisma.collection.findMany({
      where: { tenantId },
      include: { _count: { select: { items: true, channelItems: true } } },
      orderBy: { name: 'asc' },
    })
    return cols.map((c) => {
      const st = c.status
      const statusLabel = st === 'Live' ? 'Live' : st === 'Scheduled' ? 'Scheduled' : 'Draft'
      return {
        name: c.name,
        type: `${c.surface} · ${c.railKind}`,
        items: c._count.items + c._count.channelItems,
        discount: '—',
        status: statusLabel,
      }
    })
  }

  private async regionalCompliance(tenantId: string) {
    const rules = await this.prisma.regionalComplianceRule.findMany({
      where: { tenantId },
      orderBy: { region: 'asc' },
    })
    return rules.map((r) => ({
      region: r.region,
      rules: r.rulesSummary,
      certification: r.certification,
      status: r.status,
    }))
  }
}
