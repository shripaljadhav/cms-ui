import { apiGet, apiPost, apiPatch, apiDelete } from './api'
import { getTenantKey } from './contentApi'

function tenantQuery(tenant) {
  return `tenant=${encodeURIComponent(tenant)}`
}

export async function listIamUsers({ tenant = getTenantKey(), signal } = {}) {
  return apiGet(`/api/iam/users?${tenantQuery(tenant)}`, { signal })
}

export async function listIamRoles({ tenant = getTenantKey(), signal } = {}) {
  return apiGet(`/api/iam/roles?${tenantQuery(tenant)}`, { signal })
}

export async function inviteUser({ email, roleId, tenant = getTenantKey(), signal } = {}) {
  return apiPost(`/api/iam/users/invite?${tenantQuery(tenant)}`, { email, roleId }, { signal })
}

export async function updateUser(userId, patch, { tenant = getTenantKey(), signal } = {}) {
  return apiPatch(`/api/iam/users/${encodeURIComponent(userId)}?${tenantQuery(tenant)}`, patch, { signal })
}

export async function deactivateUser(userId, { tenant = getTenantKey(), signal } = {}) {
  return apiDelete(`/api/iam/users/${encodeURIComponent(userId)}?${tenantQuery(tenant)}`, { signal })
}
