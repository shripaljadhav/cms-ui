import {
  BadRequestException,
  Controller,
  Get,
  Query,
  Res,
} from '@nestjs/common'
import { Prisma } from '@prisma/client'
import type { Response } from 'express'
import { PrismaService } from '../prisma/prisma.service'
import { RequirePermissions } from '../rbac/permissions'
import { auditEventsToCsv, type AuditExportRow } from './audit-export'

function readRequestId(meta: Prisma.JsonValue | null | undefined): string {
  if (!meta || typeof meta !== 'object' || Array.isArray(meta)) return ''
  const r = (meta as Record<string, unknown>).requestId
  return typeof r === 'string' && r ? r : ''
}

function metadataJson(meta: Prisma.JsonValue | null | undefined): string {
  if (meta == null) return ''
  try {
    return JSON.stringify(meta)
  } catch {
    return ''
  }
}

function parseIsoBoundary(value: string | undefined, label: string, endOfDay = false): Date | undefined {
  if (!value?.trim()) return undefined
  const d = new Date(value.trim())
  if (Number.isNaN(d.getTime())) throw new BadRequestException(`Invalid ${label}: use ISO-8601 date/time`)
  if (endOfDay) {
    d.setUTCHours(23, 59, 59, 999)
  }
  return d
}

@Controller('/api/audit')
export class AuditController {
  constructor(private readonly prisma: PrismaService) {}

  @RequirePermissions('platform_admin')
  @Get('global')
  async listGlobal(@Query('limit') limit?: string) {
    const take = Math.min(Math.max(limit ? Number(limit) : 200, 1), 500)
    const rows = await this.prisma.auditEvent.findMany({
      orderBy: { time: 'desc' },
      take,
      include: { tenant: { select: { key: true, name: true } } },
    })
    return rows.map((r) => ({
      time: r.time.toISOString().replace('T', ' ').slice(0, 19),
      tenantKey: r.tenant.key,
      tenantName: r.tenant.name,
      actor: r.actor,
      actorUserId: r.actorUserId ?? '—',
      action: r.action,
      target: r.target ?? '—',
      ip: r.ip ?? '—',
      requestId: readRequestId(r.metadata) || '—',
    }))
  }

  @RequirePermissions('platform_admin')
  @Get('global/export')
  async exportGlobal(
    @Res({ passthrough: true }) res: Response,
    @Query('format') format = 'csv',
    @Query('tenantKey') tenantKeyFilter?: string,
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('actor') actor?: string,
    @Query('action') actionContains?: string,
    @Query('limit') limit?: string,
  ) {
    const take = Math.min(Math.max(limit ? Number(limit) : 5000, 1), 10000)
    const tFrom = parseIsoBoundary(from, 'from')
    const tTo = parseIsoBoundary(to, 'to', true)

    const where: Prisma.AuditEventWhereInput = {}
    if (tenantKeyFilter?.trim()) {
      where.tenant = { key: tenantKeyFilter.trim() }
    }
    if (tFrom || tTo) {
      where.time = {}
      if (tFrom) where.time.gte = tFrom
      if (tTo) where.time.lte = tTo
    }
    if (actor?.trim()) {
      where.actor = { contains: actor.trim(), mode: 'insensitive' }
    }
    if (actionContains?.trim()) {
      where.action = { contains: actionContains.trim(), mode: 'insensitive' }
    }

    const rows = await this.prisma.auditEvent.findMany({
      where,
      orderBy: { time: 'desc' },
      take,
      include: { tenant: { select: { key: true } } },
    })

    const mapped: AuditExportRow[] = rows.map((r) => ({
      time: r.time.toISOString(),
      tenantKey: r.tenant.key,
      actor: r.actor,
      actorUserId: r.actorUserId ?? '',
      action: r.action,
      target: r.target ?? '',
      ip: r.ip ?? '',
      requestId: readRequestId(r.metadata),
      metadata: metadataJson(r.metadata),
    }))

    return this.sendExport(res, format, `audit-global`, mapped)
  }

  @RequirePermissions('ops_read')
  @Get()
  async list(@Query('tenant') tenant = 'demo', @Query('limit') limit?: string) {
    const take = Math.min(Math.max(limit ? Number(limit) : 50, 1), 500)
    const tenantRow = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!tenantRow) return []

    const rows = await this.prisma.auditEvent.findMany({
      where: { tenantId: tenantRow.id },
      orderBy: { time: 'desc' },
      take,
    })

    return rows.map((r) => ({
      time: r.time.toISOString().replace('T', ' ').slice(0, 16),
      actor: r.actor,
      actorUserId: r.actorUserId ?? '—',
      action: r.action,
      target: r.target ?? '—',
      ip: r.ip ?? '—',
      requestId: readRequestId(r.metadata) || '—',
    }))
  }

  /** FR-AUD-02: tenant-scoped audit export with filters (retention = caller-chosen window). */
  @RequirePermissions('ops_read')
  @Get('export')
  async exportTenant(
    @Res({ passthrough: true }) res: Response,
    @Query('tenant') tenant = 'demo',
    @Query('format') format = 'csv',
    @Query('from') from?: string,
    @Query('to') to?: string,
    @Query('actor') actor?: string,
    @Query('action') actionContains?: string,
    @Query('limit') limit?: string,
  ) {
    const take = Math.min(Math.max(limit ? Number(limit) : 5000, 1), 10000)
    const tenantRow = await this.prisma.tenant.findUnique({ where: { key: tenant } })
    if (!tenantRow) throw new BadRequestException('Unknown tenant')

    const tFrom = parseIsoBoundary(from, 'from')
    const tTo = parseIsoBoundary(to, 'to', true)

    const where: Prisma.AuditEventWhereInput = { tenantId: tenantRow.id }
    if (tFrom || tTo) {
      where.time = {}
      if (tFrom) where.time.gte = tFrom
      if (tTo) where.time.lte = tTo
    }
    if (actor?.trim()) {
      where.actor = { contains: actor.trim(), mode: 'insensitive' }
    }
    if (actionContains?.trim()) {
      where.action = { contains: actionContains.trim(), mode: 'insensitive' }
    }

    const rows = await this.prisma.auditEvent.findMany({
      where,
      orderBy: { time: 'desc' },
      take,
    })

    const mapped: AuditExportRow[] = rows.map((r) => ({
      time: r.time.toISOString(),
      actor: r.actor,
      actorUserId: r.actorUserId ?? '',
      action: r.action,
      target: r.target ?? '',
      ip: r.ip ?? '',
      requestId: readRequestId(r.metadata),
      metadata: metadataJson(r.metadata),
    }))

    return this.sendExport(res, format, `audit-${tenant}`, mapped)
  }

  private sendExport(res: Response, format: string, baseName: string, rows: AuditExportRow[]) {
    const fmt = format === 'json' ? 'json' : 'csv'
    if (fmt === 'json') {
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.setHeader('Content-Disposition', `attachment; filename="${baseName}.json"`)
      return rows
    }
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="${baseName}.csv"`)
    return auditEventsToCsv(rows)
  }
}
