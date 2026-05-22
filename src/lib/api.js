import { clearStoredAuth as clearAuthStorage, getStoredAuth } from './authStorage'

const DEFAULT_BASE = 'http://localhost:4000'

/**
 * In Vite dev, prefer same-origin + proxy (see vite.config.js) so API calls work
 * regardless of IPv4/IPv6 and avoid CORS issues. Override with VITE_API_BASE_URL.
 */
export function getApiBase() {
  const fromEnv = import.meta?.env?.VITE_API_BASE_URL
  if (fromEnv) return String(fromEnv).replace(/\/$/, '')
  if (import.meta.env.DEV) return ''
  return DEFAULT_BASE
}

function buildAuthHeaders() {
  const headers = {}
  const stored = getStoredAuth()
  if (stored?.tenantKey) headers['x-tenant-key'] = stored.tenantKey
  if (stored?.accessToken) headers.Authorization = `Bearer ${stored.accessToken}`
  return headers
}

/** Clears session without importing authApi (avoids circular imports). */
function clearStoredAuth() {
  clearAuthStorage()
}

/** 401 on login/register must not wipe storage or redirect (wrong password, etc.). */
function isPublicAuthUrl(url) {
  return (
    url.includes('/api/auth/login') ||
    url.includes('/api/auth/register')
  )
}

let unauthorizedHandler = null

/** Called from `ApiAuthBridge` so expired tokens send users to login with `from`. */
export function setUnauthorizedHandler(fn) {
  unauthorizedHandler = typeof fn === 'function' ? fn : null
}

/**
 * Extract a human-readable message from NestJS / common JSON error bodies.
 * @param {string} text - raw response body
 * @returns {{ message: string, payload: object|null }}
 */
export function parseApiErrorPayload(text) {
  if (!text || typeof text !== 'string') {
    return { message: '', payload: null }
  }
  try {
    const payload = JSON.parse(text)
    if (payload && typeof payload === 'object') {
      const m = payload.message
      if (Array.isArray(m)) {
        return { message: m.filter(Boolean).join('; '), payload }
      }
      if (typeof m === 'string' && m.trim()) {
        return { message: m.trim(), payload }
      }
    }
  } catch {
    /* not JSON */
  }
  return { message: text.trim().slice(0, 800), payload: null }
}

/**
 * @param {Error & { status?: number, body?: string, payload?: object }} err
 * @returns {string}
 */
export function getApiErrorMessage(err) {
  if (!err) return 'Request failed'
  if (err.payload && typeof err.payload === 'object' && err.payload.message) {
    const m = err.payload.message
    if (Array.isArray(m)) return m.filter(Boolean).join('; ')
    if (typeof m === 'string' && m.trim()) return m.trim()
  }
  if (err.body) {
    const { message } = parseApiErrorPayload(err.body)
    if (message) return message
  }
  return err.message || 'Request failed'
}

async function throwForFailedResponse(res, url, method) {
  if (res.status === 401 && !isPublicAuthUrl(url)) {
    clearStoredAuth()
    try {
      unauthorizedHandler?.()
    } catch {
      /* ignore */
    }
  }
  const text = await res.text().catch(() => '')
  let payload = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = null
  }
  const fromNest = payload && typeof payload === 'object' ? payload.message : null
  const nestLine =
    Array.isArray(fromNest)
      ? fromNest.filter(Boolean).join('; ')
      : typeof fromNest === 'string'
        ? fromNest.trim()
        : ''
  const parsed = parseApiErrorPayload(text)
  const fallback = `${method} ${url} failed: ${res.status} ${res.statusText}`
  const err = new Error(nestLine || parsed.message || fallback)
  err.status = res.status
  err.body = text
  err.payload = payload && typeof payload === 'object' ? payload : parsed.payload
  throw err
}

/**
 * @param {string} path
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function apiGet(path, options = {}) {
  const { signal } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { Accept: 'application/json', ...buildAuthHeaders() }
  const res = await fetch(url, { headers, signal })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'GET')
  }
  return await res.json()
}

/**
 * @param {string} path
 * @param {object} body
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function apiPatch(path, body, options = {}) {
  const { signal } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json', ...buildAuthHeaders() }
  const res = await fetch(url, { method: 'PATCH', headers, body: JSON.stringify(body ?? {}), signal })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'PATCH')
  }
  return await res.json()
}

/**
 * @param {string} path
 * @param {object} body
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function apiPut(path, body, options = {}) {
  const { signal } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json', ...buildAuthHeaders() }
  const res = await fetch(url, { method: 'PUT', headers, body: JSON.stringify(body ?? {}), signal })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'PUT')
  }
  return await res.json()
}

/**
 * @param {string} path
 * @param {object} body
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function apiPost(path, body, options = {}) {
  const { signal } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json', ...buildAuthHeaders() }
  const res = await fetch(url, { method: 'POST', headers, body: JSON.stringify(body ?? {}), signal })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'POST')
  }
  return await res.json()
}

/**
 * @param {string} path
 * @param {{ signal?: AbortSignal }} [options]
 */
export async function apiDelete(path, options = {}) {
  const { signal } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { Accept: 'application/json', ...buildAuthHeaders() }
  const res = await fetch(url, { method: 'DELETE', headers, signal })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'DELETE')
  }
  const ct = res.headers.get('content-type') ?? ''
  if (ct.includes('application/json')) return await res.json()
  return {}
}

/**
 * POST multipart/form-data with upload progress. Do not set Content-Type (browser sets boundary).
 * @param {string} path
 * @param {FormData} formData
 * @param {{ signal?: AbortSignal, onProgress?: (fraction: number) => void }} [options]
 * @returns {Promise<unknown>}
 */
export function apiPostMultipart(path, formData, options = {}) {
  const { signal, onProgress } = options
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', url)
    const headers = buildAuthHeaders()
    for (const [k, v] of Object.entries(headers)) {
      if (v != null && String(v) !== '') xhr.setRequestHeader(k, v)
    }
    xhr.responseType = 'json'

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && typeof onProgress === 'function') {
        onProgress(e.total ? e.loaded / e.total : 0)
      }
    }

    const onAbort = () => {
      xhr.abort()
      const err = new Error('Aborted')
      err.name = 'AbortError'
      reject(err)
    }

    if (signal) {
      if (signal.aborted) {
        onAbort()
        return
      }
      signal.addEventListener('abort', onAbort, { once: true })
    }

    xhr.onload = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
      const status = xhr.status
      if (status === 401 && !isPublicAuthUrl(url)) {
        clearStoredAuth()
        try {
          unauthorizedHandler?.()
        } catch {
          /* ignore */
        }
      }
      if (status >= 200 && status < 300) {
        const body = xhr.response
        if (body != null && typeof body === 'object') {
          resolve(body)
          return
        }
        try {
          resolve(JSON.parse(xhr.responseText || '{}'))
        } catch {
          resolve({})
        }
        return
      }
      const text = xhr.responseText || ''
      let payload = null
      try {
        payload = text ? JSON.parse(text) : null
      } catch {
        payload = null
      }
      const fromNest = payload && typeof payload === 'object' ? payload.message : null
      const nestLine = Array.isArray(fromNest)
        ? fromNest.filter(Boolean).join('; ')
        : typeof fromNest === 'string'
          ? fromNest.trim()
          : ''
      const err = new Error(nestLine || `POST ${url} failed: ${status}`)
      err.status = status
      err.body = text
      err.payload = payload && typeof payload === 'object' ? payload : null
      reject(err)
    }

    xhr.onerror = () => {
      if (signal) signal.removeEventListener('abort', onAbort)
      reject(new Error('Network error'))
    }

    xhr.send(formData)
  })
}

/**
 * Download an authenticated export (CSV/JSON) as a file. Uses `Content-Disposition` filename when present.
 * @param {string} path - full path with query, e.g. `/api/audit/export?tenant=demo&format=csv`
 * @param {string} [fallbackFilename]
 * @returns {Promise<void>}
 */
export async function downloadAuthenticatedExport(path, fallbackFilename = 'export.bin') {
  const url = `${getApiBase()}${path.startsWith('/') ? path : `/${path}`}`
  const headers = { Accept: '*/*', ...buildAuthHeaders() }
  const res = await fetch(url, { headers })
  if (!res.ok) {
    await throwForFailedResponse(res, url, 'GET')
  }
  const blob = await res.blob()
  const cd = res.headers.get('Content-Disposition')
  let filename = fallbackFilename
  const m = cd && /filename="([^"]+)"/.exec(cd)
  if (m) filename = m[1]
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.rel = 'noopener'
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 0)
}
