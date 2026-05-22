import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet, getApiErrorMessage } from '../lib/api'
import { buildTenantQuery } from '../lib/tenantQuery'

/**
 * Load a tenant-scoped JSON array from GET `apiPath?tenant=…&…extraQuery`.
 * @param {string} apiPath e.g. `/api/monetization/tax-rails` (no query string)
 * @param {{ extraQuery?: Record<string, string | number> }} [options]
 */
export function useTenantApiList(apiPath, options = {}) {
  const { extraQuery = {} } = options
  const extraKey = JSON.stringify(extraQuery)
  const qs = useMemo(() => buildTenantQuery(JSON.parse(extraKey)), [extraKey])

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(
    async (signal) => {
      setError(null)
      setLoading(true)
      try {
        const url = `${apiPath}?${qs}`
        const data = await apiGet(url, { signal })
        if (signal?.aborted) return
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        if (e?.name === 'AbortError') return
        setRows([])
        setError(getApiErrorMessage(e))
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [apiPath, qs],
  )

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const retry = useCallback(() => load(undefined), [load])

  return { rows, loading, error, retry }
}
