import { apiDelete, apiGet, apiPatch, apiPost } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function listRightsWindows({ signal } = {}) {
  return apiGet(`/api/rights-windows?${buildTenantQuery()}`, { signal })
}

export async function createRightsWindow(body, { signal } = {}) {
  return apiPost(`/api/rights-windows?${buildTenantQuery()}`, body, { signal })
}

export async function updateRightsWindow(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing rights window id')
  return apiPatch(`/api/rights-windows/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

/** @param {string} csv */
export async function importRightsWindowsCsv(csv, { signal } = {}) {
  return apiPost(`/api/rights-windows/import?${buildTenantQuery()}`, { csv }, { signal })
}

export async function deleteRightsWindow(id, { signal } = {}) {
  if (!id) throw new Error('Missing rights window id')
  return apiDelete(`/api/rights-windows/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}
