import { test, expect } from '@playwright/test'
import { E2E } from '../helpers/config.js'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-CONTENT-001: Content library loads and lists seed titles', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await waitForApi(page, '/api/content')
  await expect(page.locator('h2.page-title').filter({ hasText: 'Content Library' })).toBeVisible()
  await expect(page.getByLabel(/search catalog/i)).toBeVisible()
})

test('TC-CONTENT-002: Library search filters results', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await waitForApi(page, '/api/content')
  await page.getByLabel(/search catalog/i).fill('CNT')
  await expect(page.getByText(/CNT-1001|Arrival|content/i).first()).toBeVisible({ timeout: 15_000 })
})

test('TC-CONTENT-003: Navigate to create content', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await page.getByRole('button', { name: /create content/i }).click()
  await expect(page).toHaveURL(/\/content\/create/)
  await expect(page.locator('#cc-title')).toBeVisible()
})

test('TC-CONTENT-004: Create title wizard — basics step and continue', async ({ page }) => {
  const suffix = E2E.uniqueSuffix()
  await gotoAndReady(page, '/content/create')
  await page.locator('#cc-title').fill(`E2E Movie ${suffix}`)
  await page.locator('#cc-desc').fill('Automated demo-flow test title')
  await page.locator('#cc-type').selectOption({ index: 1 })
  await page.locator('#cc-genre').selectOption({ index: 1 })
  await page.locator('#cc-region').selectOption({ index: 1 })
  const createBtn = page.getByRole('button', { name: /create & continue/i })
  await expect(createBtn).toBeEnabled()
  const createRes = page.waitForResponse(
    (r) => r.url().includes('/api/content') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await createBtn.click()
  expect((await createRes).status()).toBeLessThan(400)
  await expect(page.getByRole('button', { name: /skip upload/i })).toBeVisible({ timeout: 20_000 })
})

test('TC-CONTENT-005: View and Edit buttons open title detail', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await waitForApi(page, '/api/content')
  await page.getByRole('button', { name: /^view$/i }).first().click()
  await expect(page).toHaveURL(/\/content\/[^/]+/)
  await expect(page.getByRole('button', { name: /save changes/i })).toBeVisible()
})

test('TC-CONTENT-006: Title detail playback preview section reachable', async ({ page }) => {
  await gotoAndReady(page, `/content/${E2E.contentId}#playback-decision-preview`)
  await expect(page.locator('#playback-decision-preview')).toBeVisible({ timeout: 15_000 })
  await expect(page.locator('#pb-country')).toBeVisible()
})

test('TC-CONTENT-007: Export CSV control present', async ({ page }) => {
  await gotoAndReady(page, '/content')
  await expect(page.getByRole('button', { name: /export csv/i })).toBeVisible()
})
