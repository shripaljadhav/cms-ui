import { apiDelete, apiGet, apiPatch, apiPost, apiPostMultipart } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function createCoupon(body, { signal } = {}) {
  return apiPost(`/api/monetization/coupons?${buildTenantQuery()}`, body, { signal })
}

export async function updateCoupon(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing coupon id')
  return apiPatch(`/api/monetization/coupons/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteCoupon(id, { signal } = {}) {
  if (!id) throw new Error('Missing coupon id')
  return apiDelete(`/api/monetization/coupons/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function listPlans({ signal } = {}) {
  return apiGet(`/api/monetization/plans?${buildTenantQuery()}`, { signal })
}

export async function createPlan(body, { signal } = {}) {
  return apiPost(`/api/monetization/plans?${buildTenantQuery()}`, body, { signal })
}

export async function updatePlan(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing plan id')
  return apiPatch(`/api/monetization/plans/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deletePlan(id, { signal } = {}) {
  if (!id) throw new Error('Missing plan id')
  return apiDelete(`/api/monetization/plans/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createEntitlementRule(body, { signal } = {}) {
  return apiPost(`/api/monetization/entitlements?${buildTenantQuery()}`, body, { signal })
}

export async function updateEntitlementRule(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing entitlement rule id')
  return apiPatch(`/api/monetization/entitlements/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteEntitlementRule(id, { signal } = {}) {
  if (!id) throw new Error('Missing entitlement rule id')
  return apiDelete(`/api/monetization/entitlements/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createPaymentRail(body, { signal } = {}) {
  return apiPost(`/api/monetization/payment-rails?${buildTenantQuery()}`, body, { signal })
}

export async function updatePaymentRail(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing payment rail id')
  return apiPatch(`/api/monetization/payment-rails/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deletePaymentRail(id, { signal } = {}) {
  if (!id) throw new Error('Missing payment rail id')
  return apiDelete(`/api/monetization/payment-rails/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createTaxRail(body, { signal } = {}) {
  return apiPost(`/api/monetization/tax-rails?${buildTenantQuery()}`, body, { signal })
}

export async function updateTaxRail(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing tax rail id')
  return apiPatch(`/api/monetization/tax-rails/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteTaxRail(id, { signal } = {}) {
  if (!id) throw new Error('Missing tax rail id')
  return apiDelete(`/api/monetization/tax-rails/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createFastChannel(body, { signal } = {}) {
  return apiPost(`/api/monetization/fast?${buildTenantQuery()}`, body, { signal })
}

export async function updateFastChannel(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing FAST channel id')
  return apiPatch(`/api/monetization/fast/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteFastChannel(id, { signal } = {}) {
  if (!id) throw new Error('Missing FAST channel id')
  return apiDelete(`/api/monetization/fast/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createSsaiConfig(body, { signal } = {}) {
  return apiPost(`/api/monetization/ssai?${buildTenantQuery()}`, body, { signal })
}

export async function updateSsaiConfig(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing SSAI config id')
  return apiPatch(`/api/monetization/ssai/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteSsaiConfig(id, { signal } = {}) {
  if (!id) throw new Error('Missing SSAI config id')
  return apiDelete(`/api/monetization/ssai/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function fetchAdPolicy({ signal } = {}) {
  return apiGet(`/api/monetization/ads/policy?${buildTenantQuery()}`, { signal })
}

export async function updateAdPolicy(body, { signal } = {}) {
  return apiPatch(`/api/monetization/ads/policy?${buildTenantQuery()}`, body, { signal })
}

export async function listAdScenarios({ signal } = {}) {
  return apiGet(`/api/monetization/ads/scenarios?${buildTenantQuery()}`, { signal })
}

export async function listAdCreatives({ signal } = {}) {
  return apiGet(`/api/monetization/ads/creatives?${buildTenantQuery()}`, { signal })
}

/** Upload MP4 (or other) house/promo creative to tenant storage. */
export async function uploadAdCreative(file, { name, signal, onProgress } = {}) {
  if (!file) throw new Error('Missing file')
  const fd = new FormData()
  fd.append('file', file)
  const q = buildTenantQuery(name ? { name } : {})
  return apiPostMultipart(`/api/monetization/ads/creatives/upload?${q}`, fd, { signal, onProgress })
}

export async function deleteAdCreative(id, { signal } = {}) {
  if (!id) throw new Error('Missing creative id')
  return apiDelete(`/api/monetization/ads/creatives/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createAdScenario(body, { signal } = {}) {
  return apiPost(`/api/monetization/ads/scenarios?${buildTenantQuery()}`, body, { signal })
}

export async function updateAdScenario(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing ad scenario id')
  return apiPatch(`/api/monetization/ads/scenarios/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteAdScenario(id, { signal } = {}) {
  if (!id) throw new Error('Missing ad scenario id')
  return apiDelete(`/api/monetization/ads/scenarios/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createTargetingKey(body, { signal } = {}) {
  return apiPost(`/api/monetization/ads/targeting-keys?${buildTenantQuery()}`, body, { signal })
}

export async function updateTargetingKey(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing targeting key id')
  return apiPatch(`/api/monetization/ads/targeting-keys/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteTargetingKey(id, { signal } = {}) {
  if (!id) throw new Error('Missing targeting key id')
  return apiDelete(`/api/monetization/ads/targeting-keys/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function createGenreBlacklistItem(body, { signal } = {}) {
  return apiPost(`/api/monetization/ads/genre-blacklist?${buildTenantQuery()}`, body, { signal })
}

export async function updateGenreBlacklistItem(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing genre blacklist id')
  return apiPatch(`/api/monetization/ads/genre-blacklist/${encodeURIComponent(id)}?${buildTenantQuery()}`, body, { signal })
}

export async function deleteGenreBlacklistItem(id, { signal } = {}) {
  if (!id) throw new Error('Missing genre blacklist id')
  return apiDelete(`/api/monetization/ads/genre-blacklist/${encodeURIComponent(id)}?${buildTenantQuery()}`, { signal })
}

export async function fetchBillingSummaryExport({ signal } = {}) {
  return apiGet(`/api/monetization/exports/billing-summary?${buildTenantQuery()}`, { signal })
}

export async function fetchTaxRailsExport({ signal } = {}) {
  return apiGet(`/api/monetization/exports/tax-rails?${buildTenantQuery()}`, { signal })
}

export function downloadJsonFile(data, filename) {
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}
