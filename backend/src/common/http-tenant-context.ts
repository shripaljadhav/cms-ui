import type { Request } from 'express'

/**
 * Resolves tenant key from request (header → ?tenant= → JWT default).
 * Aligns with `TenantStatusGuard` and audit attribution.
 */
export function resolveEffectiveTenantKey(req: Pick<Request, 'headers' | 'query'>, jwtTenantKey?: string): string {
  const q = req.query?.tenant
  const fromQuery = Array.isArray(q) ? q[0] : q
  const h = req.headers['x-tenant-key'] ?? req.headers['x-tenant']
  const headerVal = typeof h === 'string' ? h : Array.isArray(h) ? h[0] : undefined
  const raw = headerVal ?? fromQuery ?? jwtTenantKey
  return typeof raw === 'string' ? raw.trim() : ''
}
