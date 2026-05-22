import { expect } from '@playwright/test'
import { E2E, tenantQuery } from './config.js'

/** @returns {Promise<{ request: import('@playwright/test').APIRequestContext, token: string, tenantKey: string }>} */
export async function createApiContext(playwright) {
  const request = await playwright.request.newContext({
    baseURL: E2E.baseURL,
    extraHTTPHeaders: { Accept: 'application/json' },
  })

  const loginRes = await request.post('/api/auth/login', {
    data: { email: E2E.email, password: E2E.password, tenantKey: E2E.tenantKey },
  })
  expect(loginRes.ok(), `login failed: ${loginRes.status()} ${await loginRes.text()}`).toBeTruthy()
  const loginBody = await loginRes.json()
  const token = loginBody.accessToken || loginBody.token
  expect(token, 'login response must include accessToken').toBeTruthy()

  return { request, token, tenantKey: E2E.tenantKey }
}

/** Authenticated GET/POST/PATCH/DELETE with tenant + bearer. */
export function apiHeaders(token, tenantKey = E2E.tenantKey) {
  return {
    Authorization: `Bearer ${token}`,
    'x-tenant-key': tenantKey,
    Accept: 'application/json',
  }
}

export async function apiGet(request, token, path) {
  const sep = path.includes('?') ? '&' : '?'
  const url = path.includes('tenant=') ? path : `${path}${sep}${tenantQuery()}`
  return request.get(url, { headers: apiHeaders(token) })
}

export async function apiPost(request, token, path, data = {}) {
  const sep = path.includes('?') ? '&' : '?'
  const url = path.includes('tenant=') ? path : `${path}${sep}${tenantQuery()}`
  return request.post(url, { headers: apiHeaders(token), data })
}

export async function apiPatch(request, token, path, data = {}) {
  const sep = path.includes('?') ? '&' : '?'
  const url = path.includes('tenant=') ? path : `${path}${sep}${tenantQuery()}`
  return request.patch(url, { headers: apiHeaders(token), data })
}

export async function apiDelete(request, token, path) {
  const sep = path.includes('?') ? '&' : '?'
  const url = path.includes('tenant=') ? path : `${path}${sep}${tenantQuery()}`
  return request.delete(url, { headers: apiHeaders(token) })
}

export async function expectOk(res, label = 'request') {
  const text = await res.text()
  expect(res.ok(), `${label}: ${res.status()} ${text.slice(0, 400)}`).toBeTruthy()
  if (!text) return null
  try {
    return JSON.parse(text)
  } catch {
    return text
  }
}
