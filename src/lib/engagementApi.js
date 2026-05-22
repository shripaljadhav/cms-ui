import { apiGet, apiPost } from './api'
import { buildTenantQuery } from './tenantQuery'

export async function listChallenges({ signal } = {}) {
  return apiGet(`/api/engagement/challenges?${buildTenantQuery()}`, { signal })
}

export async function createChallenge(body, { signal } = {}) {
  return apiPost(`/api/engagement/challenges?${buildTenantQuery()}`, body, { signal })
}

export async function launchChallenge(id, { signal } = {}) {
  return apiPost(`/api/engagement/challenges/${encodeURIComponent(id)}/launch?${buildTenantQuery()}`, {}, { signal })
}

export async function getLeaderboard(limit = 20, { signal } = {}) {
  const q = buildTenantQuery({ limit: String(limit) })
  return apiGet(`/api/engagement/leaderboard?${q}`, { signal })
}
