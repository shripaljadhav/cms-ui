import { apiGet } from './api'

/** Server-side VAST fetch + parse → first linear MP4 (for in-CMS preview only). */
export async function resolveVastPreviewMp4(vastUrl, { signal } = {}) {
  if (!vastUrl || typeof vastUrl !== 'string') {
    return { url: null, error: 'Missing VAST URL' }
  }
  return apiGet(`/api/ads/preview/resolve-mp4?url=${encodeURIComponent(vastUrl)}`, { signal })
}
