import { Controller, Get, Param, Query, Req } from '@nestjs/common'
import type { Request } from 'express'
import { RequirePermissions } from '../rbac/permissions'
import { FeaturesService } from './features.service'

function resolveTenantKey(req: Request, qTenant?: string): string {
  const h = req.headers['x-tenant-key'] ?? req.headers['x-tenant']
  if (typeof h === 'string' && h.trim()) return h.trim()
  if (qTenant && String(qTenant).trim()) return String(qTenant).trim()
  return 'demo'
}

/**
 * Catalog-style feature rows for legacy UI tables. Known keys read from Prisma; others return [].
 */
@Controller('/api/features')
export class FeaturesController {
  constructor(private readonly features: FeaturesService) {}

  @RequirePermissions('content_read')
  @Get(':key')
  getByKey(@Param('key') key: string, @Query('tenant') tenant: string | undefined, @Req() req: Request) {
    return this.features.rowsForKey(key, resolveTenantKey(req, tenant))
  }
}
