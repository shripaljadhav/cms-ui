import { test, expect } from '@playwright/test'
import { E2E } from '../helpers/config.js'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-PLAYBACK-001: Title detail shows playback preview', async ({ page }) => {
  await page.goto(`/content/${E2E.contentId}#playback-decision-preview`)
  await waitForApi(page, `/api/content/${E2E.contentId}`)
  await expect(page.locator('h2', { hasText: 'Playback preview' }).first()).toBeVisible()
  await expect(page.locator('#pb-country')).toBeVisible()
})

test('TC-PLAYBACK-002: Run preview calls playback-decision API', async ({ page }) => {
  await page.goto(`/content/${E2E.contentId}#playback-decision-preview`)
  await page.locator('#pb-country').fill('IN')
  await page.locator('#pb-tier').selectOption('subscriber').catch(() =>
    page.locator('#pb-tier').selectOption({ label: /subscriber/i }),
  )
  await page.locator('#pb-plan').selectOption({ index: 1 }).catch(() => {})
  const previewReq = page.waitForResponse((r) => r.url().includes('/api/distribution/playback-decision'), {
    timeout: 30_000,
  })
  await page.getByRole('button', { name: /run preview/i }).click()
  const res = await previewReq
  expect(res.status()).toBeLessThan(400)
})

test('TC-CONTENT-DET-001: Save metadata PATCH succeeds', async ({ page }) => {
  await gotoAndReady(page, `/content/${E2E.contentId}`)
  const titleInput = page.locator('input').filter({ has: page.locator('xpath=..//label[contains(.,"Title")]') }).first()
  const alt = page.getByLabel(/^title$/i).or(page.locator('input[name="title"]')).first()
  const field = (await titleInput.count()) ? titleInput : alt
  if (await field.isVisible().catch(() => false)) {
    const val = await field.inputValue()
    await field.fill(val)
    const patch = page.waitForResponse(
      (r) => r.url().includes(`/api/content/${E2E.contentId}`) && r.request().method() === 'PATCH',
      { timeout: 30_000 },
    )
    await page.getByRole('button', { name: /save changes/i }).click()
    const res = await patch
    expect(res.status()).toBeLessThan(400)
  }
})

test('TC-CONTENT-DET-002: Processing tab lists pipeline jobs', async ({ page }) => {
  await gotoAndReady(page, `/content/${E2E.contentId}/processing`)
  await waitForApi(page, '/api/pipeline/jobs')
  await expect(page.getByText(/pipeline|processing|jobs/i).first()).toBeVisible()
})

test('TC-CONTENT-DET-003: Episodes page loads for series', async ({ page }) => {
  await gotoAndReady(page, `/content/${E2E.contentIdSeries}/episodes`)
  await expect(page.getByText(/episode|season/i).first()).toBeVisible({ timeout: 20_000 })
})
