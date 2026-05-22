import { apiDelete, apiGet, apiPatch, apiPost } from './api'
import { buildTenantQuery } from './tenantQuery'

const q = () => buildTenantQuery()

export async function listLiveChannels({ signal } = {}) {
  return apiGet(`/api/distribution/live/channels?${q()}`, { signal })
}

export async function listLiveEvents({ signal } = {}) {
  return apiGet(`/api/distribution/live-events?${q()}`, { signal })
}

export async function createLiveChannel(body, { signal } = {}) {
  return apiPost(`/api/distribution/live/channels?${q()}`, body, { signal })
}

export async function updateLiveChannel(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing channel id')
  return apiPatch(`/api/distribution/live/channels/${encodeURIComponent(id)}?${q()}`, body, { signal })
}

export async function deleteLiveChannel(id, { signal } = {}) {
  if (!id) throw new Error('Missing channel id')
  return apiDelete(`/api/distribution/live/channels/${encodeURIComponent(id)}?${q()}`, { signal })
}

export async function createGeoRule(body, { signal } = {}) {
  return apiPost(`/api/distribution/geo?${q()}`, body, { signal })
}

export async function updateGeoRule(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing geo rule id')
  return apiPatch(`/api/distribution/geo/${encodeURIComponent(id)}?${q()}`, body, { signal })
}

export async function deleteGeoRule(id, { signal } = {}) {
  if (!id) throw new Error('Missing geo rule id')
  return apiDelete(`/api/distribution/geo/${encodeURIComponent(id)}?${q()}`, { signal })
}

export async function createDrmPolicy(body, { signal } = {}) {
  return apiPost(`/api/distribution/drm?${q()}`, body, { signal })
}

export async function updateDrmPolicy(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing DRM policy id')
  return apiPatch(`/api/distribution/drm/${encodeURIComponent(id)}?${q()}`, body, { signal })
}

export async function deleteDrmPolicy(id, { signal } = {}) {
  if (!id) throw new Error('Missing DRM policy id')
  return apiDelete(`/api/distribution/drm/${encodeURIComponent(id)}?${q()}`, { signal })
}

export async function createCatchupPolicy(body, { signal } = {}) {
  return apiPost(`/api/distribution/catchup?${q()}`, body, { signal })
}

export async function updateCatchupPolicy(id, body, { signal } = {}) {
  if (!id) throw new Error('Missing catch-up policy id')
  return apiPatch(`/api/distribution/catchup/${encodeURIComponent(id)}?${q()}`, body, { signal })
}

export async function deleteCatchupPolicy(id, { signal } = {}) {
  if (!id) throw new Error('Missing catch-up policy id')
  return apiDelete(`/api/distribution/catchup/${encodeURIComponent(id)}?${q()}`, { signal })
}

/**
 * Evaluate geo, VPN, rights, parental lock, DRM context, and CDN selection for playback.
 * @param {string} contentId
 * @param {{
 *   country?: string
 *   vpn?: boolean
 *   deviceType?: string
 *   userTier?: 'free' | 'subscriber'
 *   plan?: string
 *   parentalUnlocked?: boolean
 * }} ctx
 */
/** Append a failover / steering audit row for operations. */
export async function recordCdnFailoverEvent(body, { signal } = {}) {
  return apiPost(`/api/distribution/cdn/failover-policy?${q()}`, body, { signal })
}

export async function fetchPlaybackDecision(contentId, ctx = {}, { signal } = {}) {
  if (!contentId) throw new Error('Missing content id')
  const extra = { country: ctx.country?.trim() || 'IN' }
  if (ctx.vpn === true) extra.vpn = 'true'
  else if (ctx.vpn === false) extra.vpn = 'false'
  if (ctx.deviceType?.trim()) extra.deviceType = ctx.deviceType.trim()
  if (ctx.userTier === 'free' || ctx.userTier === 'subscriber') extra.userTier = ctx.userTier
  if (ctx.plan?.trim()) extra.plan = ctx.plan.trim()
  if (ctx.parentalUnlocked === true) extra.parentalUnlocked = 'true'
  else if (ctx.parentalUnlocked === false) extra.parentalUnlocked = 'false'
  const qs = buildTenantQuery(extra)
  return apiGet(`/api/distribution/playback-decision/${encodeURIComponent(contentId)}?${qs}`, { signal })
}
