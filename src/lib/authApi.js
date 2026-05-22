import { apiGet, apiPost } from './api'
import { clearStoredAuth, getStoredAuth, setStoredAuth } from './authStorage'

export { clearStoredAuth, getStoredAuth }

export async function login({ email, password, tenantKey = 'demo', remember = true }) {
  const res = await apiPost('/api/auth/login', { email, password, tenantKey })
  setStoredAuth({
    accessToken: res.accessToken,
    tenant: res.tenant,
    email: res.user?.email ?? email,
    remember,
  })
  return res
}

export async function register({ email, password, tenantKey = 'demo', remember = true }) {
  const res = await apiPost('/api/auth/register', { email, password, tenantKey })
  setStoredAuth({
    accessToken: res.accessToken,
    tenant: res.tenant,
    email: res.user?.email ?? email,
    remember,
  })
  return res
}

export async function fetchMe() {
  return apiGet('/api/auth/me')
}

export function logout() {
  clearStoredAuth()
}
