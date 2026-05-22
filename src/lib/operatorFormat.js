/** Human-readable previews for operator-facing tables (avoid raw JSON in primary UI). */

export function summarizeLifecycleSteps(steps) {
  if (!Array.isArray(steps)) return '—'
  if (steps.length === 0) return 'No steps'
  return steps
    .map((s) => {
      const tier = s?.tier != null ? String(s.tier) : '—'
      const d = s?.offsetDays != null ? `after ${s.offsetDays}d` : ''
      const r = Array.isArray(s?.regions) && s.regions.length ? s.regions.join(', ') : ''
      return [tier, d, r].filter(Boolean).join(' · ')
    })
    .join(' → ')
}

/** Turn camelCase or snake_case keys into short labels for tables. */
export function humanizeFieldKey(key) {
  if (key == null || typeof key !== 'string') return '—'
  const spaced = key
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .trim()
  return spaced.replace(/\b\w/g, (c) => c.toUpperCase())
}

export function formatRoutingConditionsPreview(conditions) {
  if (conditions == null) return '—'
  if (typeof conditions !== 'object') return String(conditions)
  const entries = Object.entries(conditions)
  if (entries.length === 0) return '—'
  return entries
    .map(([k, v]) => `${k}: ${typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}`)
    .join('; ')
}
