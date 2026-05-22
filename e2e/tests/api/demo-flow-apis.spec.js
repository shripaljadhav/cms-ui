/**
 * Demo-flow API contract tests — every backend surface used in the 15-step demo.
 * Run with UI stack up (Vite proxies /api → :4000).
 */
import { test, expect } from '@playwright/test'
import { createApiContext, apiGet, apiPost, apiPatch, apiDelete, expectOk } from '../../helpers/api.js'
import { E2E } from '../../helpers/config.js'

let request
let token

test.beforeAll(async ({ playwright }) => {
  const ctx = await createApiContext(playwright)
  request = ctx.request
  token = ctx.token
})

test.describe('Auth & health', () => {
  test('TC-AUTH-API-001: GET /health returns ok', async () => {
    const res = await request.get('/health')
    await expectOk(res, 'health')
  })

  test('TC-AUTH-API-002: GET /api/auth/me with session', async () => {
    const res = await apiGet(request, token, '/api/auth/me')
    const body = await expectOk(res, 'me')
    expect(body.email || body.user?.email).toBeTruthy()
  })
})

test.describe('Dashboard data APIs', () => {
  test('TC-DASH-API-001: GET /api/content list', async () => {
    const body = await expectOk(await apiGet(request, token, '/api/content'), 'content list')
    expect(Array.isArray(body.items ?? body)).toBeTruthy()
  })

  test('TC-DASH-API-002: GET /api/pipeline/jobs', async () => {
    await expectOk(await apiGet(request, token, '/api/pipeline/jobs'), 'pipeline jobs')
  })

  test('TC-DASH-API-003: GET /api/insights/revenue-breakdown', async () => {
    const body = await expectOk(await apiGet(request, token, '/api/insights/revenue-breakdown'), 'revenue')
    expect(body).toBeTruthy()
  })
})

test.describe('Content APIs', () => {
  test('TC-CONTENT-API-001: GET /api/content/:id seed title', async () => {
    const body = await expectOk(
      await apiGet(request, token, `/api/content/${E2E.contentId}`),
      'content by id',
    )
    expect(body.id || body.content?.id).toBeTruthy()
  })

  test('TC-CONTENT-API-002: POST /api/content create + PATCH metadata', async () => {
    const suffix = E2E.uniqueSuffix()
    const created = await expectOk(
      await apiPost(request, token, '/api/content', {
        title: `E2E Title ${suffix}`,
        contentType: 'movie',
        genre: 'Drama',
        language: 'en',
        region: 'IN',
        status: 'Draft',
      }),
      'create content',
    )
    const id = created.id
    expect(id).toBeTruthy()
    await expectOk(
      await apiPatch(request, token, `/api/content/${id}`, { title: `E2E Updated ${suffix}` }),
      'patch content',
    )
  })

  test('TC-CONTENT-API-003: GET playback-decision for seed title', async () => {
    const path = `/api/distribution/playback-decision/${E2E.contentId}?country=IN&device=web&tier=subscriber&plan=Premium`
    const body = await expectOk(await apiGet(request, token, path), 'playback decision')
    expect(body.allow !== undefined || body.reason).toBeTruthy()
  })
})

test.describe('Rights APIs', () => {
  test('TC-RIGHTS-API-001: GET /api/rights-windows', async () => {
    await expectOk(await apiGet(request, token, '/api/rights-windows'), 'rights list')
  })

  test('TC-RIGHTS-API-002: POST + DELETE rights window', async () => {
    const created = await expectOk(
      await apiPost(request, token, '/api/rights-windows', {
        region: 'EU',
        tier: 'premium',
        status: 'Active',
        startDate: '2026-01-01',
      }),
      'create rights',
    )
    const id = created.id
    expect(id).toBeTruthy()
    await expectOk(await apiDelete(request, token, `/api/rights-windows/${id}`), 'delete rights')
  })
})

test.describe('Pipeline APIs', () => {
  test('TC-PIPE-API-001: GET /api/pipeline/jobs', async () => {
    await expectOk(await apiGet(request, token, '/api/pipeline/jobs'), 'ingest jobs')
  })

  test('TC-PIPE-API-002: POST queue job for seed content', async () => {
    const body = await expectOk(
      await apiPost(request, token, `/api/pipeline/content/${E2E.contentId}/jobs`, {
        type: 'transcode',
        inputUri: 's3://demo/e2e/sample.mp4',
      }),
      'queue job',
    )
    expect(body.id ?? body.jobId ?? body.status).toBeTruthy()
  })
})

test.describe('Collections APIs', () => {
  test('TC-COLL-API-001: GET /api/collections', async () => {
    await expectOk(await apiGet(request, token, '/api/collections'), 'collections')
  })

  test('TC-COLL-API-002: POST rail + DELETE', async () => {
    const suffix = E2E.uniqueSuffix()
    const created = await expectOk(
      await apiPost(request, token, '/api/collections', {
        name: `E2E Rail ${suffix}`,
        surface: 'home',
        railType: 'vod',
        status: 'Draft',
      }),
      'create collection',
    )
    const id = created.id
    expect(id).toBeTruthy()
    await expectOk(await apiDelete(request, token, `/api/collections/${id}`), 'delete collection')
  })
})

test.describe('Distribution APIs', () => {
  test('TC-GEO-API-001: GET + POST + DELETE geo rule', async () => {
    await expectOk(await apiGet(request, token, '/api/distribution/geo'), 'geo list')
    const created = await expectOk(
      await apiPost(request, token, '/api/distribution/geo', {
        rule: `E2E Geo ${E2E.uniqueSuffix()}`,
        match: 'country:XX',
        action: 'block',
        vpn: 'strict',
      }),
      'create geo',
    )
    await expectOk(await apiDelete(request, token, `/api/distribution/geo/${created.id}`), 'delete geo')
  })

  test('TC-DRM-API-001: GET + POST + DELETE DRM profile', async () => {
    await expectOk(await apiGet(request, token, '/api/distribution/drm'), 'drm list')
    const created = await expectOk(
      await apiPost(request, token, '/api/distribution/drm', {
        label: `E2E DRM ${E2E.uniqueSuffix()}`,
        status: 'Active',
        devices: 'web,mobile',
        policy: 'L3',
      }),
      'create drm',
    )
    await expectOk(await apiDelete(request, token, `/api/distribution/drm/${created.id}`), 'delete drm')
  })

  test('TC-LIVE-API-001: GET + POST + DELETE live channel', async () => {
    await expectOk(await apiGet(request, token, '/api/distribution/live/channels'), 'channels')
    const created = await expectOk(
      await apiPost(request, token, '/api/distribution/live/channels', {
        name: `E2E CH ${E2E.uniqueSuffix()}`,
        type: 'linear',
        epgId: `epg-e2e-${E2E.uniqueSuffix()}`,
        adBreak: '2',
        status: 'Active',
      }),
      'create channel',
    )
    await expectOk(
      await apiDelete(request, token, `/api/distribution/live/channels/${created.id}`),
      'delete channel',
    )
  })
})

test.describe('Monetization APIs', () => {
  test('TC-SUBS-API-001: GET plans + entitlements + payment-rails', async () => {
    await expectOk(await apiGet(request, token, '/api/monetization/plans'), 'plans')
    await expectOk(await apiGet(request, token, '/api/monetization/entitlements'), 'entitlements')
    await expectOk(await apiGet(request, token, '/api/monetization/payment-rails'), 'payment rails')
  })

  test('TC-SUBS-API-002: POST plan + DELETE', async () => {
    const suffix = E2E.uniqueSuffix()
    const created = await expectOk(
      await apiPost(request, token, '/api/monetization/plans', {
        name: `E2E Plan ${suffix}`,
        price: '9.99',
        quality: 'HD',
        devices: '3',
        access: 'All VOD',
        status: 'Draft',
      }),
      'create plan',
    )
    await expectOk(await apiDelete(request, token, `/api/monetization/plans/${created.id}`), 'delete plan')
  })

  test('TC-ADS-API-001: GET ad scenarios + targeting + genre blacklist', async () => {
    await expectOk(await apiGet(request, token, '/api/monetization/ads/scenarios'), 'scenarios')
    await expectOk(await apiGet(request, token, '/api/monetization/ads/targeting-keys'), 'targeting')
    await expectOk(await apiGet(request, token, '/api/monetization/ads/genre-blacklist'), 'genre blacklist')
    await expectOk(await apiGet(request, token, '/api/monetization/ads/creatives'), 'creatives')
  })

  test('TC-ADS-API-002: POST ad scenario + DELETE', async () => {
    const created = await expectOk(
      await apiPost(request, token, '/api/monetization/ads/scenarios', {
        title: `E2E Scenario ${E2E.uniqueSuffix()}`,
        coverage: 'vod',
        behavior: 'replace',
        status: 'Draft',
        vastUrlTemplate: 'https://example.com/vast?content_id={{contentId}}',
      }),
      'create scenario',
    )
    await expectOk(
      await apiDelete(request, token, `/api/monetization/ads/scenarios/${created.id}`),
      'delete scenario',
    )
  })
})

test.describe('Operations APIs', () => {
  test('TC-MOD-API-001: GET /api/moderation/queue', async () => {
    const body = await expectOk(await apiGet(request, token, '/api/moderation/queue'), 'moderation queue')
    expect(Array.isArray(body) || Array.isArray(body?.items) || Array.isArray(body?.cases)).toBeTruthy()
  })

  test('TC-MOD-API-002: POST moderation case', async () => {
    const body = await expectOk(
      await apiPost(request, token, '/api/moderation/cases', {
        title: `E2E Case ${E2E.uniqueSuffix()}`,
        reason: 'Automated QA case',
        severity: 'medium',
        source: 'e2e',
      }),
      'create moderation case',
    )
    expect(body.id ?? body.internalId).toBeTruthy()
  })

  test('TC-USERS-API-001: GET /api/iam/users + roles', async () => {
    await expectOk(await apiGet(request, token, '/api/iam/users'), 'users')
    await expectOk(await apiGet(request, token, '/api/iam/roles'), 'roles')
  })

  test('TC-USERS-API-002: POST invite user', async () => {
    const roles = await expectOk(await apiGet(request, token, '/api/iam/roles'), 'roles')
    const roleId = Array.isArray(roles) ? roles[0]?.id : roles?.items?.[0]?.id
    expect(roleId).toBeTruthy()
    const body = await expectOk(
      await apiPost(request, token, '/api/iam/users/invite', {
        email: `e2e-api-${E2E.uniqueSuffix()}@demo.local`,
        roleId,
      }),
      'invite user',
    )
    expect(body.type ?? body.userId ?? body.id).toBeTruthy()
  })
})

test.describe('Platform & insights APIs', () => {
  test('TC-TENANT-API-001: GET /api/platform/tenants', async () => {
    const res = await request.get('/api/platform/tenants', { headers: { Authorization: `Bearer ${token}` } })
    await expectOk(res, 'tenants')
  })

  test('TC-TENANT-API-002: GET /api/platform/tenants/demo', async () => {
    const res = await request.get('/api/platform/tenants/demo', {
      headers: { Authorization: `Bearer ${token}` },
    })
    await expectOk(res, 'tenant demo')
  })

  test('TC-REV-API-001: GET revenue breakdown', async () => {
    await expectOk(await apiGet(request, token, '/api/insights/revenue-breakdown'), 'revenue breakdown')
  })

  test('TC-QA-API-001: GET /api/qa/catalog', async () => {
    const res = await request.get('/api/qa/catalog', { headers: { Authorization: `Bearer ${token}` } })
    const body = await expectOk(res, 'qa catalog')
    expect(body.testCases?.length).toBeGreaterThan(10)
  })
})
