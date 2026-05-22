import { apiGet, apiPatch, apiPost } from './api'
import { getTenantKey } from './contentApi'

export async function listPipelineJobs({ tenant = getTenantKey(), contentId, signal } = {}) {
  const q = new URLSearchParams({ tenant })
  if (contentId) q.set('contentId', contentId)
  return apiGet(`/api/pipeline/jobs?${q.toString()}`, { signal })
}

/**
 * Create a pipeline job for a catalog title (e.g. type `live_vod` + `liveEventId`).
 * Needs `pipeline_write`.
 */
export async function createPipelineJobForContent(contentId, body, { tenant = getTenantKey(), signal } = {}) {
  if (!contentId) throw new Error('Missing content id')
  return apiPost(
    `/api/pipeline/content/${encodeURIComponent(contentId)}/jobs?tenant=${encodeURIComponent(tenant)}`,
    body,
    { signal },
  )
}

/** Reset all failed jobs for a title to `queued` (needs `pipeline_write`). */
export async function retryFailedPipelineJobsForContent(contentId, { tenant = getTenantKey(), signal } = {}) {
  if (!contentId) throw new Error('Missing content id')
  return apiPost(`/api/pipeline/content/${encodeURIComponent(contentId)}/retry-failed?tenant=${encodeURIComponent(tenant)}`, {}, { signal })
}

/** Reset one failed job to `queued`. */
export async function retryPipelineJob(jobId, { tenant = getTenantKey(), signal } = {}) {
  if (!jobId) throw new Error('Missing job id')
  return apiPost(`/api/pipeline/jobs/${encodeURIComponent(jobId)}/retry?tenant=${encodeURIComponent(tenant)}`, {}, { signal })
}

export async function listTranscodeProfiles({ tenant = getTenantKey(), signal } = {}) {
  return apiGet(`/api/pipeline/profiles?tenant=${encodeURIComponent(tenant)}`, { signal })
}

export async function listQcPolicies({ tenant = getTenantKey(), signal } = {}) {
  return apiGet(`/api/pipeline/qc?tenant=${encodeURIComponent(tenant)}`, { signal })
}

export async function createQcPolicy(body, { tenant = getTenantKey(), signal } = {}) {
  return apiPost(`/api/pipeline/qc?tenant=${encodeURIComponent(tenant)}`, body, { signal })
}

export async function patchQcPolicy(id, body, { tenant = getTenantKey(), signal } = {}) {
  return apiPatch(`/api/pipeline/qc/${encodeURIComponent(id)}?tenant=${encodeURIComponent(tenant)}`, body, { signal })
}

export async function listStoragePolicies({ tenant = getTenantKey(), signal } = {}) {
  return apiGet(`/api/pipeline/storage/policies?tenant=${encodeURIComponent(tenant)}`, { signal })
}

export async function createStoragePolicy(body, { tenant = getTenantKey(), signal } = {}) {
  return apiPost(`/api/pipeline/storage/policies?tenant=${encodeURIComponent(tenant)}`, body, { signal })
}

export async function patchStoragePolicy(id, body, { tenant = getTenantKey(), signal } = {}) {
  return apiPatch(`/api/pipeline/storage/policies/${encodeURIComponent(id)}?tenant=${encodeURIComponent(tenant)}`, body, {
    signal,
  })
}
