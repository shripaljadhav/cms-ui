import { getTenantKey } from './contentApi'

/**
 * Build query string with `tenant` from localStorage (or default) plus optional params.
 * @param {Record<string, string | number | boolean | undefined | null>} [extraParams]
 * @returns {string} e.g. `tenant=demo&limit=100`
 */
export function buildTenantQuery(extraParams = {}) {
  const q = new URLSearchParams()
  q.set('tenant', getTenantKey())
  for (const [key, value] of Object.entries(extraParams)) {
    if (value != null && value !== '') q.set(key, String(value))
  }
  return q.toString()
}
