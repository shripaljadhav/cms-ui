import { apiDelete, apiGet, apiPatch, apiPost, apiPut } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function listProductPacks(params = {}, { signal } = {}) {
  const qs = new URLSearchParams()
  const tenantQs = buildTenantQuery()
  tenantQs.split('&').forEach((p) => {
    const [k, v] = p.split('=')
    if (k) qs.set(k, v ?? '')
  })
  if (params.packType) qs.set('packType', params.packType)
  if (params.status) qs.set('status', params.status)
  if (params.title) qs.set('title', params.title)
  return apiGet(`/api/monetization/product-packs?${qs.toString()}`, { signal })
}

export async function getProductPack(id, { signal } = {}) {
  return apiGet(`/api/monetization/product-packs/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createProductPack(body, { signal } = {}) {
  return apiPost(`/api/monetization/product-packs?${buildTenantQuery()}`, body, { signal })
}

export async function updateProductPack(id, body, { signal } = {}) {
  return apiPatch(
    `/api/monetization/product-packs/${encodeURIComponent(id)}?${buildTenantQuery()}`,
    body,
    { signal },
  )
}

export async function publishProductPack(id, { signal } = {}) {
  return apiPost(
    `/api/monetization/product-packs/${encodeURIComponent(id)}/publish?${buildTenantQuery()}`,
    {},
    { signal },
  )
}

export async function unpublishProductPack(id, { signal } = {}) {
  return apiPost(
    `/api/monetization/product-packs/${encodeURIComponent(id)}/unpublish?${buildTenantQuery()}`,
    {},
    { signal },
  )
}

export async function upsertPackEntitlement(id, body, { signal } = {}) {
  return apiPut(
    `/api/monetization/product-packs/${encodeURIComponent(id)}/entitlement?${buildTenantQuery()}`,
    body,
    { signal },
  )
}

export async function deleteProductPack(id, { signal } = {}) {
  return apiDelete(
    `/api/monetization/product-packs/${encodeURIComponent(id)}?${buildTenantQuery()}`,
    { signal },
  )
}

export const PACK_TYPE_OPTIONS = [
  { value: '', label: 'All pack types' },
  { value: 'companion_pack', label: 'Companion Pack' },
  { value: 'base_pack', label: 'Base Pack' },
  { value: 'addon_pack', label: 'Add-on Pack' },
]

export function packTypeLabel(packType) {
  const map = {
    companion_pack: 'Companion Pack',
    base_pack: 'Base Pack',
    addon_pack: 'Add-on Pack',
  }
  return map[packType] ?? packType ?? 'Pack'
}

export const DEFAULT_PLATFORMS = {
  atv: { enabled: false, limit: 0 },
  mobile: { enabled: true, limit: 3 },
  tablet: { enabled: true, limit: 3 },
  web: { enabled: true, limit: 3 },
}
