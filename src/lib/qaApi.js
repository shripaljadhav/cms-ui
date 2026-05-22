import { apiDelete, apiGet, apiPatch, apiPost } from './api'

export async function fetchQaCatalog({ signal } = {}) {
  return apiGet('/api/qa/catalog', { signal })
}

export async function fetchQaCsvTemplate({ signal } = {}) {
  return apiGet('/api/qa/csv-template', { signal })
}

export async function fetchQaLatestRun({ signal } = {}) {
  return apiGet('/api/qa/runs/latest', { signal })
}

export async function runQaTests(body, { signal } = {}) {
  const payload = body ?? { suite: 'all' }
  if (Array.isArray(payload.testIds) && payload.testIds.length === 0) {
    delete payload.testIds
  }
  return apiPost('/api/qa/runs', payload, { signal })
}

export async function runQaTestCase(id, { signal } = {}) {
  return apiPost(`/api/qa/test-cases/${encodeURIComponent(id)}/run`, {}, { signal })
}

export async function createQaTestCase(body, { signal } = {}) {
  return apiPost('/api/qa/test-cases', body, { signal })
}

export async function uploadQaTestCasesCsv(csv, { signal } = {}) {
  return apiPost('/api/qa/test-cases/upload', { csv }, { signal })
}

export async function deleteQaTestCase(id, { signal } = {}) {
  return apiDelete(`/api/qa/test-cases/${encodeURIComponent(id)}`, { signal })
}

export async function patchQaTestCase(id, body, { signal } = {}) {
  return apiPatch(`/api/qa/test-cases/${encodeURIComponent(id)}`, body, { signal })
}
