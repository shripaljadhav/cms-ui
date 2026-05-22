import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common'
import { PrismaService } from '../prisma/prisma.service'

const TIERS = new Set(['svod', 'avod', 'tvod', 'free'])

function splitCsvLine(line: string): string[] {
  const out: string[] = []
  let cur = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === '"') {
      inQ = !inQ
      continue
    }
    if ((c === ',' || c === '\t') && !inQ) {
      out.push(cur.trim())
      cur = ''
      continue
    }
    cur += c
  }
  out.push(cur.trim())
  return out
}

function parseCsvMatrix(text: string): string[][] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\ufeff/, '').trim())
    .filter((l) => l.length > 0 && !l.startsWith('#'))
    .map(splitCsvLine)
}

@Injectable()
export class RightsService {
  constructor(private readonly prisma: PrismaService) {}

  private async requireTenant(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) throw new NotFoundException('Tenant not found')
    return t
  }

  async listWindows(tenantKey: string) {
    const t = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!t) return []

    return this.prisma.rightsWindow.findMany({
      where: { tenantId: t.id },
      orderBy: [{ startDate: 'desc' }, { region: 'asc' }],
      include: {
        content: { select: { id: true, title: true } },
      },
    })
  }

  private parseDate(label: string, raw: unknown): Date {
    if (raw == null || raw === '') throw new BadRequestException(`${label} is required`)
    const d = new Date(typeof raw === 'string' || typeof raw === 'number' ? raw : String(raw))
    if (Number.isNaN(d.getTime())) throw new BadRequestException(`Invalid ${label}`)
    return d
  }

  async createWindow(
    tenantKey: string,
    body: {
      contentId?: string | null
      region: string
      startDate: Date
      endDate?: Date | null
      tier?: string
      status?: string
    },
  ) {
    const t = await this.requireTenant(tenantKey)
    const region = typeof body.region === 'string' ? body.region.trim() : ''
    if (!region) throw new BadRequestException('region is required')

    let contentId: string | null = null
    if (body.contentId != null && String(body.contentId).trim() !== '') {
      const cid = String(body.contentId).trim()
      const content = await this.prisma.content.findFirst({ where: { id: cid, tenantId: t.id } })
      if (!content) throw new NotFoundException('Content not found')
      contentId = cid
    }

    const tier =
      typeof body.tier === 'string' && TIERS.has(body.tier.toLowerCase())
        ? body.tier.toLowerCase()
        : 'svod'
    const status = typeof body.status === 'string' && body.status.trim() ? body.status.trim() : 'active'

    return this.prisma.rightsWindow.create({
      data: {
        tenantId: t.id,
        contentId,
        region,
        startDate: body.startDate,
        endDate: body.endDate ?? null,
        tier,
        status,
      },
      include: { content: { select: { id: true, title: true } } },
    })
  }

  async updateWindow(
    tenantKey: string,
    id: string,
    body: {
      contentId?: string | null
      region?: string
      startDate?: Date
      endDate?: Date | null
      tier?: string
      status?: string
    },
  ) {
    const t = await this.requireTenant(tenantKey)
    const existing = await this.prisma.rightsWindow.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Rights window not found')

    const patch: Record<string, unknown> = {}

    if ('contentId' in body) {
      if (body.contentId == null || String(body.contentId).trim() === '') {
        patch.contentId = null
      } else {
        const cid = String(body.contentId).trim()
        const content = await this.prisma.content.findFirst({ where: { id: cid, tenantId: t.id } })
        if (!content) throw new NotFoundException('Content not found')
        patch.contentId = cid
      }
    }
    if (typeof body.region === 'string') {
      const region = body.region.trim()
      if (!region) throw new BadRequestException('region cannot be empty')
      patch.region = region
    }
    if (body.startDate != null) patch.startDate = body.startDate
    if ('endDate' in body) patch.endDate = body.endDate ?? null
    if (typeof body.tier === 'string') {
      const tl = body.tier.toLowerCase()
      if (!TIERS.has(tl)) throw new BadRequestException('Invalid tier')
      patch.tier = tl
    }
    if (typeof body.status === 'string' && body.status.trim()) {
      patch.status = body.status.trim()
    }

    if (Object.keys(patch).length === 0) {
      return this.prisma.rightsWindow.findFirst({
        where: { id, tenantId: t.id },
        include: { content: { select: { id: true, title: true } } },
      })
    }

    return this.prisma.rightsWindow.update({
      where: { id },
      data: patch,
      include: { content: { select: { id: true, title: true } } },
    })
  }

  async deleteWindow(tenantKey: string, id: string) {
    const t = await this.requireTenant(tenantKey)
    const existing = await this.prisma.rightsWindow.findFirst({ where: { id, tenantId: t.id } })
    if (!existing) throw new NotFoundException('Rights window not found')
    await this.prisma.rightsWindow.delete({ where: { id } })
    return { ok: true }
  }

  /** Used by controller to coerce JSON date strings. */
  coerceCreateBody(body: Record<string, unknown>) {
    const startDate = this.parseDate('startDate', body?.startDate)
    let endDate: Date | null | undefined
    if ('endDate' in body) {
      if (body.endDate == null || body.endDate === '') endDate = null
      else endDate = this.parseDate('endDate', body.endDate)
    }
    return {
      contentId: body?.contentId as string | null | undefined,
      region: typeof body?.region === 'string' ? body.region : '',
      startDate,
      endDate,
      tier: typeof body?.tier === 'string' ? body.tier : undefined,
      status: typeof body?.status === 'string' ? body.status : undefined,
    }
  }

  coercePatchBody(body: Record<string, unknown>) {
    const out: {
      contentId?: string | null
      region?: string
      startDate?: Date
      endDate?: Date | null
      tier?: string
      status?: string
    } = {}
    if ('contentId' in body) {
      if (body.contentId == null || body.contentId === '') out.contentId = null
      else if (typeof body.contentId === 'string') out.contentId = body.contentId
    }
    if (typeof body?.region === 'string') out.region = body.region
    if ('startDate' in body && body.startDate != null && body.startDate !== '') {
      out.startDate = this.parseDate('startDate', body.startDate)
    }
    if ('endDate' in body) {
      if (body.endDate == null || body.endDate === '') out.endDate = null
      else out.endDate = this.parseDate('endDate', body.endDate)
    }
    if (typeof body?.tier === 'string') out.tier = body.tier
    if (typeof body?.status === 'string') out.status = body.status
    return out
  }

  /**
   * CSV columns: region, startDate, endDate (optional), contentId (optional), tier (optional), status (optional).
   * First row may be a header starting with "region". Dates: ISO-8601 or values parseable by Date.
   */
  async importFromCsv(tenantKey: string, csv: string, maxRows = 500) {
    const trimmed = typeof csv === 'string' ? csv.trim() : ''
    if (!trimmed) {
      throw new BadRequestException('csv body is required')
    }

    const matrix = parseCsvMatrix(trimmed)
    if (matrix.length === 0) {
      return { created: 0, skippedEmpty: 0, errors: [] as { row: number; message: string }[] }
    }

    let headerRows = 0
    if (matrix[0]?.[0]?.toLowerCase() === 'region') {
      headerRows = 1
    }

    const dataRows = matrix.slice(headerRows)
    if (dataRows.length > maxRows) {
      throw new BadRequestException(`At most ${maxRows} data rows per import`)
    }

    const errors: { row: number; message: string }[] = []
    let created = 0
    let skippedEmpty = 0

    for (let i = 0; i < dataRows.length; i++) {
      const row = dataRows[i]
      const rowNum = headerRows + i + 1

      const region = row[0]?.trim()
      if (!region) {
        skippedEmpty++
        continue
      }

      const startRaw = row[1]?.trim()
      if (!startRaw) {
        errors.push({ row: rowNum, message: 'Missing startDate (column 2)' })
        continue
      }

      let startDate: Date
      try {
        startDate = this.parseDate('startDate', startRaw)
      } catch (e: any) {
        errors.push({ row: rowNum, message: e?.message ?? 'Invalid startDate' })
        continue
      }

      const endRaw = row[2]?.trim()
      let endDate: Date | null | undefined
      if (endRaw) {
        try {
          endDate = this.parseDate('endDate', endRaw)
        } catch (e: any) {
          errors.push({ row: rowNum, message: e?.message ?? 'Invalid endDate' })
          continue
        }
      }

      const contentIdRaw = row[3]?.trim()
      const tierRaw = row[4]?.trim()
      const statusRaw = row[5]?.trim()

      try {
        await this.createWindow(tenantKey, {
          region,
          startDate,
          endDate,
          contentId: contentIdRaw || undefined,
          tier: tierRaw || undefined,
          status: statusRaw || undefined,
        })
        created++
      } catch (e: any) {
        const msg = e?.response?.message ?? e?.message ?? 'Failed'
        errors.push({
          row: rowNum,
          message: Array.isArray(msg) ? msg.join('; ') : String(msg),
        })
      }
    }

    return { created, skippedEmpty, errors }
  }
}
