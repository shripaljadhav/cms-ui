import { useCallback, useEffect, useMemo, useState } from 'react'
import { apiGet, getApiErrorMessage } from './api'

/**
 * Load feature-flag rows for a given module key from the platform features service.
 *
 * @param {string} key
 * @param {unknown[] | { fallbackRows?: unknown[]; useFallbackOnError?: boolean }} [second]
 *        If an array, treated as legacy `fallbackRows` and used when the request fails (previous behavior).
 *        If an object, `useFallbackOnError` defaults to false (fail loud with `error` set).
 * @returns {{ rows: unknown[], loading: boolean, error: string | null, retry: () => void }}
 */
export function useFeatureRows(key, second) {
  const isLegacyArray = Array.isArray(second)
  const useFallbackOnError = isLegacyArray ? true : (second?.useFallbackOnError ?? false)
  const fallbackSerialized = JSON.stringify(isLegacyArray ? second : (second?.fallbackRows ?? []))
  const fallbackRows = useMemo(() => {
    try {
      return JSON.parse(fallbackSerialized)
    } catch {
      return []
    }
  }, [fallbackSerialized])

  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(
    async (signal) => {
      setError(null)
      setLoading(true)
      try {
        const data = await apiGet(`/api/features/${encodeURIComponent(key)}`, { signal })
        if (signal?.aborted) return
        setRows(Array.isArray(data) ? data : [])
      } catch (e) {
        if (e?.name === 'AbortError') return
        if (useFallbackOnError) {
          setRows(Array.isArray(fallbackRows) ? fallbackRows : [])
        } else {
          setRows([])
        }
        setError(getApiErrorMessage(e))
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [key, useFallbackOnError, fallbackRows],
  )

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const retry = useCallback(() => load(undefined), [load])

  return { rows, loading, error, retry }
}
