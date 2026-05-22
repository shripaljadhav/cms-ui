import { useCallback, useEffect, useState } from 'react'
import { apiGet, getApiErrorMessage } from '../lib/api'

/** Platform-admin: all tenants (no tenant filter). */
export function usePlatformTenants() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const data = await apiGet('/api/platform/tenants', { signal })
      if (signal?.aborted) return
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      if (e?.name === 'AbortError') return
      setRows([])
      setError(getApiErrorMessage(e))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const retry = useCallback(() => load(undefined), [load])

  return { rows, loading, error, retry }
}
