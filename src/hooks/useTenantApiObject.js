import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet, getApiErrorMessage } from '../lib/api'
import { buildTenantQuery } from '../lib/tenantQuery'

/**
 * Load tenant-scoped JSON object from GET `apiPath?tenant=…&…extraQuery`.
 * @param {string} apiPath
 * @param {{ extraQuery?: Record<string, string | number> }} [options]
 */
export function useTenantApiObject(apiPath, options = {}) {
  const { extraQuery = {} } = options
  const extraKey = JSON.stringify(extraQuery)
  const qs = useMemo(() => buildTenantQuery(JSON.parse(extraKey)), [extraKey])

  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(
    async (signal) => {
      setError(null)
      setLoading(true)
      try {
        const url = `${apiPath}?${qs}`
        const res = await apiGet(url, { signal })
        if (signal?.aborted) return
        setData(res && typeof res === 'object' ? res : null)
      } catch (e) {
        if (e?.name === 'AbortError') return
        setData(null)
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

  return { data, loading, error, retry }
}
