import { apiGet, apiPatch, apiPost, apiPostMultipart, apiPut } from './api'

export function getTenantKey() {
  if (typeof window === 'undefined') return 'demo'
  return window.localStorage.getItem('ottcms.tenantKey') || 'demo'
}

/**
 * @param {object} [opts]
 * @param {string} [opts.q] Search across id, title, genre, type, region
 * @param {string} [opts.status] Exact operational status (omit when "All Status")
 * @param {string} [opts.type] Exact type string (omit when "All Types")
 * @param {string} [opts.region] Exact region (omit when "All Regions")
 * @param {string} [opts.segment] Segment chip: All | Premium | UGC | Short-form | Needs Review | Live
 * @param {number} [opts.limit] Max rows (default 500, server-capped)
 */
export async function listContent({
  tenant = getTenantKey(),
  signal,
  presignThumbnails = false,
  q,
  status,
  type,
  region,
  segment,
  limit = 500,
} = {}) {
  const sp = new URLSearchParams()
  sp.set('tenant', tenant)
  if (presignThumbnails) sp.set('presignThumbnails', '1')
  if (q != null && String(q).trim() !== '') sp.set('q', String(q).trim())
  if (status != null && status !== '' && status !== 'All Status') sp.set('status', status)
  if (type != null && type !== '' && type !== 'All Types') sp.set('type', type)
  if (region != null && region !== '' && region !== 'All Regions') sp.set('region', region)
  if (segment != null && segment !== '' && segment !== 'All') sp.set('segment', segment)
  if (limit != null) sp.set('limit', String(Math.min(Math.max(Number(limit) || 500, 1), 500)))
  return apiGet(`/api/content?${sp.toString()}`, { signal })
}

/** Presigned HTTPS URL for poster, banner, thumbnail, or source (mezzanine) video. */
export async function getContentAssetUrl(contentId, kind, { tenant = getTenantKey(), signal } = {}) {
  if (!contentId) return null
  return apiGet(
    `/api/content/${encodeURIComponent(contentId)}/asset-url?tenant=${encodeURIComponent(tenant)}&kind=${encodeURIComponent(kind)}`,
    { signal },
  )
}

/** Upload poster, banner, or thumbnail image to object storage. Requires `content_write`. */
export async function uploadContentImageAsset(
  contentId,
  kind,
  file,
  { tenant = getTenantKey(), signal, onProgress } = {},
) {
  if (!contentId) throw new Error('Missing content id')
  if (!kind || !['poster', 'banner', 'thumbnail'].includes(kind)) throw new Error('kind must be poster, banner, or thumbnail')
  if (!file) throw new Error('Missing file')
  const fd = new FormData()
  fd.append('file', file)
  return apiPostMultipart(
    `/api/uploads/content/${encodeURIComponent(contentId)}/${kind}?tenant=${encodeURIComponent(tenant)}`,
    fd,
    { signal, onProgress },
  )
}

export async function getContentById(id, { tenant = getTenantKey(), signal } = {}) {
  if (!id) return null
  return apiGet(`/api/content/${encodeURIComponent(id)}?tenant=${encodeURIComponent(tenant)}`, { signal })
}

/** Resolved ad cue summary for this title (delivery mode, scenario, cue list). */
export async function getContentAdPlaybackPolicy(id, { tenant = getTenantKey(), signal } = {}) {
  if (!id) return null
  return apiGet(
    `/api/content/${encodeURIComponent(id)}/ad-playback-policy?tenant=${encodeURIComponent(tenant)}`,
    { signal },
  )
}

export async function updateContentById(id, patch, { tenant = getTenantKey(), signal } = {}) {
  if (!id) throw new Error('Missing content id')
  return apiPatch(`/api/content/${encodeURIComponent(id)}?tenant=${encodeURIComponent(tenant)}`, patch, {
    signal,
  })
}

export async function createContent(payload, { tenant = getTenantKey(), signal } = {}) {
  return apiPost(`/api/content?tenant=${encodeURIComponent(tenant)}`, payload, { signal })
}

/** Multipart source upload; requires `pipeline_write`. Field name must be `file`. */
export async function uploadContentSource(
  contentId,
  file,
  { tenant = getTenantKey(), signal, onProgress } = {},
) {
  if (!contentId) throw new Error('Missing content id')
  if (!file) throw new Error('Missing file')
  const fd = new FormData()
  fd.append('file', file)
  return apiPostMultipart(
    `/api/uploads/content/${encodeURIComponent(contentId)}/source?tenant=${encodeURIComponent(tenant)}`,
    fd,
    { signal, onProgress },
  )
}

/** Save India-catalog classification tier for a title. */
export async function upsertContentClassification(
  contentId,
  body,
  { tenant = getTenantKey(), signal } = {},
) {
  if (!contentId) throw new Error('Missing content id')
  return apiPut(
    `/api/content/${encodeURIComponent(contentId)}/classification?tenant=${encodeURIComponent(tenant)}`,
    body,
    { signal },
  )
}

export async function bulkUpdatePublishingStatus(
  ids,
  publishingStatus,
  { tenant = getTenantKey(), signal } = {},
) {
  return apiPost(
    `/api/content/bulk/status?tenant=${encodeURIComponent(tenant)}`,
    {
      ids,
      status: publishingStatus,
    },
    { signal },
  )
}

/** Seasons include nested `episodes` when returned from API. */
export async function listSeasons(contentId, { tenant = getTenantKey(), signal } = {}) {
  if (!contentId) throw new Error('Missing content id')
  return apiGet(`/api/content/${encodeURIComponent(contentId)}/seasons?tenant=${encodeURIComponent(tenant)}`, {
    signal,
  })
}

export async function createSeason(contentId, body, { tenant = getTenantKey(), signal } = {}) {
  return apiPost(
    `/api/content/${encodeURIComponent(contentId)}/seasons?tenant=${encodeURIComponent(tenant)}`,
    body,
    { signal },
  )
}

export async function createEpisode(contentId, body, { tenant = getTenantKey(), signal } = {}) {
  return apiPost(
    `/api/content/${encodeURIComponent(contentId)}/episodes?tenant=${encodeURIComponent(tenant)}`,
    body,
    { signal },
  )
}

export async function updateEpisode(episodeId, patch, { tenant = getTenantKey(), signal } = {}) {
  if (!episodeId) throw new Error('Missing episode id')
  return apiPatch(
    `/api/content/episodes/${encodeURIComponent(episodeId)}?tenant=${encodeURIComponent(tenant)}`,
    patch,
    { signal },
  )
}
