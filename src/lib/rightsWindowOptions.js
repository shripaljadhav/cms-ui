import { GEO_COUNTRY_OPTIONS } from './geoPolicyOptions'

export const RIGHTS_TITLE_SCOPE_OPTIONS = [
  { value: 'specific', label: 'One catalog title' },
  { value: 'all', label: 'All titles (tenant-wide window)' },
]

export const RIGHTS_REGION_OPTIONS = [
  { value: 'GLOBAL', label: 'Global (all countries)' },
  ...GEO_COUNTRY_OPTIONS.map((c) => ({ value: c.code, label: c.label })),
]

export const RIGHTS_TIER_OPTIONS = [
  { value: 'svod', label: 'SVOD (subscription)' },
  { value: 'avod', label: 'AVOD (ads)' },
  { value: 'tvod', label: 'TVOD (rent / buy)' },
  { value: 'free', label: 'Free' },
]

export const RIGHTS_STATUS_OPTIONS = [
  { value: 'active', label: 'Active — used at playback' },
  { value: 'scheduled', label: 'Scheduled — not yet in force' },
  { value: 'paused', label: 'Paused — ignored at playback' },
  { value: 'expired', label: 'Expired — ignored at playback' },
]

export function normalizeRightsRegion(stored) {
  const s = String(stored ?? '').trim()
  if (!s) return 'IN'
  if (/^india$/i.test(s)) return 'IN'
  if (/^global$/i.test(s)) return 'GLOBAL'
  const hit = RIGHTS_REGION_OPTIONS.find((o) => o.value.toUpperCase() === s.toUpperCase())
  return hit ? hit.value : s
}

export function regionForApi(value) {
  const v = String(value ?? '').trim()
  if (v === 'GLOBAL') return 'Global'
  return v
}

export function titleScopeFromContentId(contentId) {
  return String(contentId ?? '').trim() ? 'specific' : 'all'
}
