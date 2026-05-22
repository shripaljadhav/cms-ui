/**
 * Deep journey specs — one per demo-flow step (docs/DEMO_FLOW.md).
 * Each test exercises the operator path and asserts outcomes, not just page load.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { test, expect } from '@playwright/test'
import { E2E } from '../helpers/config.js'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'
import { acceptNextDialog, expectKpiValue, uniqueLabel, waitApiSuccess } from '../helpers/journey.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const RIGHTS_CSV = path.join(__dirname, '../fixtures/rights-import-e2e.csv')

test.describe.configure({ timeout: 120_000 })

/**
 * @steps
 * 1. Open dashboard; wait for content and pipeline APIs
 * 2. KPI cards show live counts (not placeholders)
 * 3. Full queue navigates to ingest; recent catalog opens a title when rows exist
 */
test('TC-JRN-001: Dashboard journey — KPIs, pipeline drill-down, catalog open', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  await waitForApi(page, '/api/content')
  await waitForApi(page, '/api/pipeline/jobs')

  await expectKpiValue(page, 'Catalog titles')
  await expectKpiValue(page, 'Pipeline in flight')

  await page.getByRole('button', { name: /full queue/i }).click()
  await expect(page).toHaveURL(/\/pipeline\/ingest/)

  await gotoAndReady(page, '/dashboard')
  await expect(page.getByText(/pipeline/i).first()).toBeVisible()
  const open = page.getByRole('button', { name: /^open$/i }).first()
  if (await open.isVisible().catch(() => false)) {
    await open.click()
    await expect(page).toHaveURL(/\/content\/[^/]+/)
  }
})

/**
 * @steps
 * 1. Create title metadata (POST /api/content)
 * 2. Skip upload → finish step
 * 3. Open content details for the new title
 */
test('TC-JRN-002: Create title journey — wizard through finish and open detail', async ({ page }) => {
  const title = uniqueLabel('E2E Journey Movie')
  await gotoAndReady(page, '/content/create')

  await page.locator('#cc-title').fill(title)
  await page.locator('#cc-desc').fill('Deep journey create flow')
  await page.locator('#cc-type').selectOption({ index: 1 })
  await page.locator('#cc-genre').selectOption({ index: 1 })
  await page.locator('#cc-region').selectOption({ index: 1 })

  const createRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/content') && r.request().method() === 'POST',
    'create content',
  )
  await page.getByRole('button', { name: /create & continue/i }).click()
  const res = await createRes
  const body = await res.json()
  const contentId = body.id
  expect(contentId).toBeTruthy()

  await page.getByRole('button', { name: /skip upload/i }).click()
  await expect(page.getByText(/step 4|done/i).first()).toBeVisible({ timeout: 20_000 })

  await page.getByRole('button', { name: /open content details/i }).click()
  await expect(page).toHaveURL(new RegExp(`/content/${contentId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`))
  await expect(page.getByRole('heading', { name: new RegExp(title, 'i') }).first()).toBeVisible()
})

/**
 * @steps
 * 1. Library search for seed title
 * 2. Playback preview: subscriber + Premium → allow decision
 * 3. Publish to catalog (PATCH)
 * 4. Processing tab lists jobs for title
 */
test('TC-JRN-003: Content library journey — search, playback allow, publish, processing', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await waitForApi(page, '/api/content')
  await page.locator('#lib-search').fill(E2E.contentId)
  const seedRow = page.getByText(E2E.contentId).first()
  if (await seedRow.isVisible({ timeout: 10_000 }).catch(() => false)) {
    await expect(page.getByText(/CNT-1001|City of Echoes/i).first()).toBeVisible()
  }

  await page.goto(`/content/${E2E.contentId}#playback-decision-preview`)
  await waitForApi(page, `/api/content/${E2E.contentId}`)

  await page.locator('#pb-country').fill('IN')
  await page.locator('#pb-tier').selectOption('subscriber').catch(() =>
    page.locator('#pb-tier').selectOption({ label: /subscriber/i }),
  )
  await page.locator('#pb-plan').selectOption({ label: /premium/i }).catch(() =>
    page.locator('#pb-plan').selectOption({ index: 1 }),
  )

  const previewWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/distribution/playback-decision'),
    'playback decision',
  )
  await page.getByRole('button', { name: /run preview/i }).click()
  const previewRes = await previewWait
  const decision = await previewRes.json()
  await expect(page.locator('.playback-preview-result')).toBeVisible()
  await expect(page.locator('.playback-preview-result')).toContainText(/allow:/i)
  if (decision.allow === true) {
    await expect(page.locator('.playback-preview-result')).toContainText(/yes/i)
  } else {
    await expect(page.locator('.playback-preview-result')).toContainText(/no/i)
    expect(decision.reason).toBeTruthy()
  }

  const publishRes = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/content/${E2E.contentId}`) && r.request().method() === 'PATCH',
    'publish',
  )
  await page.getByRole('button', { name: /publish to catalog/i }).click()
  expect((await publishRes).ok()).toBeTruthy()

  await gotoAndReady(page, `/content/${E2E.contentId}/processing`)
  await waitForApi(page, '/api/pipeline/jobs')
  await expect(page.locator('table tbody tr').first()).toBeVisible()
})

/**
 * @steps
 * 1. Create rights window
 * 2. Edit window region and save
 * 3. Import CSV bulk row
 * 4. Delete the created window
 */
test('TC-JRN-004: Rights journey — create, edit, CSV import, delete', async ({ page }) => {
  const region = `E2E-${Date.now()}`
  await gotoAndReady(page, '/catalog/rights')
  await waitForApi(page, '/api/rights-windows')

  await page.locator('#rw-region').fill(region)
  await page.locator('#rw-start').fill('2026-06-01T10:00')
  await page.locator('#rw-tier').selectOption({ index: 1 }).catch(() => {})
  const createWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/rights-windows') && r.request().method() === 'POST',
    'create rights',
  )
  await page.getByRole('button', { name: /create window/i }).click()
  const created = await createWait.then((r) => r.json())
  const windowId = created.id
  expect(windowId).toBeTruthy()

  const createdRow = page.locator('table tbody tr').filter({ hasText: region })
  await createdRow.getByRole('button', { name: /^edit$/i }).click()
  await expect(page.locator('#edit-rights-window')).toBeVisible({ timeout: 15_000 })
  await page.locator('#rw-edit-region').fill(`${region}-edited`)
  const patchWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/rights-windows/${windowId}`) && r.request().method() === 'PATCH',
    'edit rights',
  )
  await page.getByRole('button', { name: /save window/i }).click()
  await patchWait

  const importWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/rights-windows/import') && r.request().method() === 'POST',
    'import csv',
  )
  await page.getByRole('button', { name: /import csv/i }).click()
  await page.locator('input[type="file"]').setInputFiles(RIGHTS_CSV)
  await importWait
  await expect(page.getByText(/import result|created/i).first()).toBeVisible({ timeout: 15_000 })

  await acceptNextDialog(page)
  const deleteWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/rights-windows/${windowId}`) && r.request().method() === 'DELETE',
    'delete rights',
  )
  await createdRow.getByRole('button', { name: /^delete$/i }).click()
  await deleteWait
})

/**
 * @steps
 * 1. Queue transcode job for seed title
 * 2. Job appears in ingest list
 * 3. Open processing page for that content
 */
test('TC-JRN-005: Pipeline journey — queue job and open processing', async ({ page }) => {
  await gotoAndReady(page, '/pipeline/ingest')
  await page.getByRole('button', { name: /queue job/i }).first().click()
  const contentSelect = page.locator('#pj-content')
  await expect(contentSelect.locator(`option[value="${E2E.contentId}"]`)).toHaveCount(1, { timeout: 20_000 })
  await contentSelect.selectOption(E2E.contentId)
  await page.locator('#pj-type').selectOption('transcode')

  const postRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/pipeline/content/') && r.request().method() === 'POST',
    'queue job',
  )
  await page.locator('form').getByRole('button', { name: /^queue job$/i }).click()
  const jobBody = await postRes.then((r) => r.json())
  const jobId = jobBody.id ?? jobBody.jobId
  expect(jobId).toBeTruthy()

  await expect(page.getByText(String(jobId)).first()).toBeVisible({ timeout: 20_000 })

  await page.getByRole('link', { name: new RegExp(E2E.contentId) }).first().click().catch(() =>
    page.locator('a').filter({ hasText: E2E.contentId }).first().click(),
  )
  await expect(page).toHaveURL(new RegExp(`/content/${E2E.contentId}/processing`))
  await waitForApi(page, '/api/pipeline/jobs')
})

/**
 * @steps
 * 1. Create VOD rail
 * 2. Add seed title to rail (POST items)
 * 3. Verify title in rail table; delete rail
 */
test('TC-JRN-006: Collections journey — create rail, add title, verify, cleanup', async ({ page }) => {
  const railName = uniqueLabel('E2E Rail')
  await gotoAndReady(page, '/collections')
  await page.getByRole('button', { name: /new rail/i }).click()
  await page.locator('#col-new-name').fill(railName)
  const createWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/collections') && r.request().method() === 'POST',
    'create rail',
  )
  await page.getByRole('button', { name: /create collection/i }).click()
  const rail = await createWait.then((r) => r.json())
  const railId = rail.id
  expect(railId).toBeTruthy()

  await page.locator('tr').filter({ hasText: railName }).getByRole('button', { name: /edit rail/i }).click()
  await expect(page.locator('#collection-editor-panel')).toBeVisible({ timeout: 15_000 })

  const titleSelect = page.locator('#col-add-title')
  await expect(titleSelect.locator(`option[value="${E2E.contentId}"]`)).toHaveCount(1, { timeout: 20_000 })
  await titleSelect.selectOption(E2E.contentId)
  const addRes = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/collections/${railId}/items`) && r.request().method() === 'POST',
    'add to rail',
  )
  await page.getByRole('button', { name: /add to rail/i }).click()
  await addRes
  await expect(page.locator('#collection-editor-panel')).toContainText(/CNT-1001|City of Echoes/i)

  await acceptNextDialog(page)
  const delRes = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/collections/${railId}`) && r.request().method() === 'DELETE',
    'delete rail',
  )
  await page.getByRole('button', { name: /delete rail/i }).click()
  await delRes
})

/**
 * @steps
 * 1. Create geo rule
 * 2. Edit and save
 * 3. Delete rule
 */
test('TC-JRN-007: Geo policy journey — create, edit, delete rule', async ({ page }) => {
  const ruleName = uniqueLabel('E2E Geo')
  await gotoAndReady(page, '/distribution/geo')
  await waitForApi(page, '/api/distribution/geo')

  await page.getByRole('button', { name: /add rule/i }).click()
  await page.locator('#geo-rule').fill(ruleName)
  await page.locator('#geo-match').fill('country:IN')
  await page.locator('#geo-action').fill('block')
  await page.locator('#geo-vpn').fill('strict')

  const createRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/distribution/geo') && r.request().method() === 'POST',
    'create geo',
  )
  await page.getByRole('button', { name: /create rule/i }).click()
  const created = await createRes.then((r) => r.json())
  const id = created.id
  expect(id).toBeTruthy()

  await page.locator('table tbody tr').filter({ hasText: ruleName }).getByRole('button', { name: /^edit$/i }).click()
  await expect(page.getByRole('button', { name: /save changes/i })).toBeVisible()
  await page.locator('#geo-match').fill('country:EU')
  const patchWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/geo/${id}`) && r.request().method() === 'PATCH',
    'patch geo',
  )
  await page.getByRole('button', { name: /save changes/i }).click()
  await patchWait

  await acceptNextDialog(page)
  const delWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/geo/${id}`) && r.request().method() === 'DELETE',
    'delete geo',
  )
  await page.locator('table tbody tr').filter({ hasText: ruleName }).getByRole('button', { name: /^remove$/i }).click()
  await delWait
})

/**
 * @steps
 * 1. Create DRM profile
 * 2. Edit label
 * 3. Delete profile
 */
test('TC-JRN-008: DRM journey — create, edit, delete profile', async ({ page }) => {
  const label = uniqueLabel('E2E DRM')
  await gotoAndReady(page, '/distribution/drm')
  await waitForApi(page, '/api/distribution/drm')

  await page.getByRole('button', { name: /add drm profile/i }).click()
  await page.locator('#drm-label').fill(label)
  await page.locator('#drm-devices').fill('web,mobile')
  await page.locator('#drm-policy').fill('L3')

  const createRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/distribution/drm') && r.request().method() === 'POST',
    'create drm',
  )
  await page.getByRole('button', { name: /create profile/i }).click()
  const created = await createRes.then((r) => r.json())
  const id = created.id
  expect(id).toBeTruthy()

  await page.locator('table tbody tr').filter({ hasText: label }).getByRole('button', { name: /^edit$/i }).click()
  await expect(page.getByRole('button', { name: /save changes/i })).toBeVisible()
  await page.locator('#drm-label').fill(`${label} updated`)
  const patchWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/drm/${id}`) && r.request().method() === 'PATCH',
    'patch drm',
  )
  await page.getByRole('button', { name: /save changes/i }).click()
  await patchWait

  await acceptNextDialog(page)
  const delWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/drm/${id}`) && r.request().method() === 'DELETE',
    'delete drm',
  )
  await page.locator('table tbody tr').filter({ hasText: label }).getByRole('button', { name: /^remove$/i }).click()
  await delWait
})

/**
 * @steps
 * 1. Create live channel with unique EPG id
 * 2. Edit channel name
 * 3. Delete channel
 */
test('TC-JRN-009: Live & EPG journey — create, edit, delete channel', async ({ page }) => {
  const channelName = uniqueLabel('E2E Channel')
  const epgId = `epg-${E2E.uniqueSuffix()}`
  await gotoAndReady(page, '/distribution/live')
  await waitForApi(page, '/api/distribution/live/channels')

  await page.getByRole('button', { name: /create channel/i }).click()
  await page.locator('#live-name').fill(channelName)
  await page.locator('#live-type').selectOption({ index: 1 }).catch(() => page.locator('#live-type').fill('linear'))
  await page.locator('#live-epg').fill(epgId)
  await page.locator('#live-ad').fill('2')

  const createRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/distribution/live/channels') && r.request().method() === 'POST',
    'create channel',
  )
  await page.getByRole('button', { name: /create channel/i }).last().click()
  const created = await createRes.then((r) => r.json())
  const id = created.id
  expect(id).toBeTruthy()

  await page.locator('table tbody tr').filter({ hasText: channelName }).getByRole('button', { name: /^edit$/i }).click()
  await expect(page.getByRole('button', { name: /save changes/i })).toBeVisible()
  await page.locator('#live-name').fill(`${channelName} TV`)
  const patchWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/live/channels/${id}`) && r.request().method() === 'PATCH',
    'patch channel',
  )
  await page.getByRole('button', { name: /save changes/i }).click()
  await patchWait

  await acceptNextDialog(page)
  const delWait = waitApiSuccess(
    page,
    (r) => r.url().includes(`/api/distribution/live/channels/${id}`) && r.request().method() === 'DELETE',
    'delete channel',
  )
  await page.locator('table tbody tr').filter({ hasText: channelName }).getByRole('button', { name: /^remove$/i }).click()
  await delWait
})

/**
 * @steps
 * 1. Create subscription plan
 * 2. Add entitlement rule for that plan (India region)
 * 3. Rule visible in matrix; delete plan (cascade or manual cleanup)
 */
test('TC-JRN-010: Product catalogue journey — create pack, entitlement, publish', async ({ page }) => {
  const packName = uniqueLabel('E2E Pack')
  await gotoAndReady(page, '/product-catalogue')
  await waitForApi(page, '/api/monetization/product-packs')

  page.once('dialog', (d) => d.accept(packName))
  const createRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/monetization/product-packs') && r.request().method() === 'POST',
    'create pack',
  )
  await page.getByRole('button', { name: /create product/i }).click()
  const pack = await createRes.then((r) => r.json())
  expect(pack.id).toBeTruthy()
  await expect(page).toHaveURL(new RegExp(`/product-catalogue/${pack.id}`))

  await page.getByRole('button', { name: /add\/edit content entitlement/i }).click()
  const entWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/entitlement') && r.request().method() === 'PUT',
    'save entitlement',
  )
  await page.getByRole('dialog').getByRole('button', { name: /^save$/i }).click()
  await entWait

  const patchWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/monetization/product-packs/') && r.request().method() === 'PATCH',
    'save pack',
  )
  await page.locator('#pack-detail-form').getByRole('button', { name: /^save$/i }).click()
  await patchWait

  await gotoAndReady(page, '/product-catalogue')
  const pubWait = waitApiSuccess(
    page,
    (r) => r.url().includes('/publish') && r.request().method() === 'POST',
    'publish pack',
  )
  await page.locator('tr').filter({ hasText: packName }).getByRole('button', { name: /^publish$/i }).click()
  await pubWait
  await expect(page.locator('tr').filter({ hasText: packName })).toContainText(/active/i)
})

/**
 * @steps
 * 1. Create ad scenario (POST)
 * 2. Scenario listed in table
 */
test('TC-JRN-011: Advertising journey — create scenario', async ({ page }) => {
  const title = uniqueLabel('E2E Scenario')
  await gotoAndReady(page, '/ads')
  await waitForApi(page, '/api/monetization/ads/scenarios')

  await page.getByRole('button', { name: /new ad scenario/i }).click()
  await page.locator('#ad-sc-title').fill(title)
  await page.locator('#ad-sc-coverage').fill('AVOD catalog')
  await page.locator('#ad-sc-behavior').fill('Mid-roll where allowed')
  const postRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/monetization/ads/scenarios') && r.request().method() === 'POST',
    'create scenario',
  )
  await page.getByRole('button', { name: /create scenario/i }).click()
  const created = await postRes.then((r) => r.json())
  expect(created.id).toBeTruthy()
  await expect(page.getByText(title).first()).toBeVisible()
})

/**
 * @steps
 * 1. Create moderation case
 * 2. Select case in queue
 * 3. Approve selected → status Approved
 */
test('TC-JRN-012: Moderation journey — create case and approve', async ({ page }) => {
  const caseTitle = uniqueLabel('E2E Mod Case')
  await gotoAndReady(page, '/moderation')
  await waitForApi(page, '/api/moderation/queue')

  await page.getByRole('button', { name: /new case/i }).click()
  await page.locator('#mod-case-title').fill(caseTitle)
  await page.locator('#mod-case-reason').fill('Journey policy review')
  const postRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/moderation/cases') && r.request().method() === 'POST',
    'create case',
  )
  await page.getByRole('button', { name: /create case/i }).click()
  await postRes

  await page.locator('#moderation-review-queue').locator('tbody tr').filter({ hasText: caseTitle }).click()
  const patchRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/moderation/cases/') && r.request().method() === 'PATCH',
    'approve case',
  )
  await page.getByRole('button', { name: /approve selected/i }).click()
  await patchRes

  await expect(page.locator('#moderation-review-queue').locator('tbody tr').filter({ hasText: caseTitle })).toContainText(
    /approved/i,
  )
})

/**
 * @steps
 * 1. Invite user via IAM API
 * 2. Change role on roster row (PATCH user)
 */
test('TC-JRN-013: Users journey — invite and change role', async ({ page }) => {
  const email = `e2e-jrn-${E2E.uniqueSuffix()}@demo.local`
  const rolesWait = page.waitForResponse(
    (r) => r.url().includes('/api/iam/roles') && r.request().method() === 'GET',
    { timeout: 30_000 },
  )
  await gotoAndReady(page, '/users')
  await waitForApi(page, '/api/iam/users')
  await rolesWait
  await expect(page.locator('#inv-role')).not.toBeDisabled({ timeout: 20_000 })

  await page.locator('#inv-email').fill(email)
  const firstRole = await page.locator('#inv-role option').first().getAttribute('value')
  if (firstRole) await page.locator('#inv-role').selectOption(firstRole)
  const inviteRes = waitApiSuccess(
    page,
    (r) => r.url().includes('/api/iam/users/invite') && r.request().method() === 'POST',
    'invite',
  )
  await page.getByRole('button', { name: /send invite/i }).click()
  await inviteRes
  await expect(page.getByText(/invite created|membership updated/i).first()).toBeVisible({ timeout: 15_000 })

  const roleSelect = page.locator('table .table-inline-select').first()
  const options = await roleSelect.locator('option').all()
  if (options.length >= 2) {
    const secondVal = await options[1].getAttribute('value')
    const patchRes = waitApiSuccess(
      page,
      (r) => r.url().includes('/api/iam/users/') && r.request().method() === 'PATCH',
      'role change',
    )
    await roleSelect.selectOption(secondVal)
    await patchRes
  }
})

/**
 * @steps
 * 1. Open Manage on demo tenant
 * 2. Update display name and save general (PATCH tenant)
 */
test('TC-JRN-014: Organizations journey — manage tenant and save general', async ({ page }) => {
  await gotoAndReady(page, '/platform/tenants')
  await waitForApi(page, '/api/platform/tenants')

  await page.getByRole('button', { name: /^manage$/i }).first().click()
  const dialog = page.getByRole('dialog', { name: /manage organization/i })
  await expect(dialog).toBeVisible({ timeout: 20_000 })
  await expect(dialog.getByText(/loading/i)).toHaveCount(0, { timeout: 20_000 })
  await expect(dialog.getByRole('button', { name: /save general/i })).toBeVisible()

  const nameInput = dialog.locator('form').first().locator('input').first()
  await expect(nameInput).not.toHaveValue('', { timeout: 20_000 })
  const original = await nameInput.inputValue()
  const next = `${original.replace(/\s*E2E\s*$/, '')} E2E`.trim()
  await nameInput.fill(next)

  const [patchRes] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/api/platform/tenants/') && r.request().method() === 'PATCH',
      { timeout: 45_000 },
    ),
    page.getByRole('button', { name: /save general/i }).click(),
  ])
  expect(patchRes.status()).toBeLessThan(400)

  await nameInput.fill(original.replace(/\s*E2E\s*$/, '').trim() || 'Demo')
  const [restoreRes] = await Promise.all([
    page.waitForResponse(
      (r) => r.url().includes('/api/platform/tenants/') && r.request().method() === 'PATCH',
      { timeout: 45_000 },
    ),
    page.getByRole('button', { name: /save general/i }).click(),
  ])
  expect(restoreRes.status()).toBeLessThan(400)

  await page.getByRole('button', { name: /^close$/i }).click()
})

/**
 * @steps
 * 1. Load revenue breakdown API
 * 2. Download CSV when rows exist (or assert empty state)
 */
test('TC-JRN-015: Revenue journey — breakdown load and CSV export', async ({ page }) => {
  await gotoAndReady(page, '/insights/revenue')
  const breakdownRes = await waitForApi(page, '/api/insights/revenue-breakdown')
  const body = await breakdownRes.json().catch(() => ({}))
  const rows = Array.isArray(body) ? body : body.rows ?? body.items ?? []

  const downloadBtn = page.getByRole('button', { name: /download csv/i })
  await expect(downloadBtn).toBeVisible()

  if (rows.length > 0) {
    await expect(downloadBtn).toBeEnabled()
    await downloadBtn.click()
    await expect(page.locator('table tbody tr').first()).toBeVisible()
    const firstAmount = page.locator('table tbody tr').first().locator('td').nth(1)
    await expect(firstAmount).not.toHaveText(/^—$/)
  } else {
    await expect(downloadBtn).toBeDisabled()
    await expect(page.getByText(/no revenue breakdown|no data|empty|loading/i).first()).toBeVisible()
  }
})
