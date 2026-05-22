import { apiDelete, apiPatch, apiPost } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function createWebhook(body, { signal } = {}) {
  return apiPost(`/api/platform/webhooks?${buildTenantQuery()}`, body, { signal })
}

export async function updateWebhook(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing webhook id')
  return apiPatch(`/api/platform/webhooks/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteWebhook(id, { signal } = {}) {
  if (!id) throw new Error('Missing webhook id')
  return apiDelete(`/api/platform/webhooks/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function testWebhookDelivery({ signal } = {}) {
  return apiPost(`/api/platform/webhooks/test?${buildTenantQuery()}`, {}, { signal })
}
