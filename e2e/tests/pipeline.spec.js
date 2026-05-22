import { test, expect } from '@playwright/test'
import { E2E } from '../helpers/config.js'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-PIPE-001: Ingest jobs queue loads', async ({ page }) => {
  await gotoAndReady(page, '/pipeline/ingest')
  await waitForApi(page, '/api/pipeline/jobs')
  await expect(page.getByRole('heading', { name: /ingest/i }).first()).toBeVisible()
})

test('TC-PIPE-002: Queue job panel opens with form fields', async ({ page }) => {
  await gotoAndReady(page, '/pipeline/ingest')
  await page.getByRole('button', { name: /queue job/i }).first().click()
  await expect(page.locator('#pj-content')).toBeVisible()
  await expect(page.locator('#pj-type')).toBeVisible()
})

test('TC-PIPE-003: Queue job submits to pipeline API', async ({ page }) => {
  await gotoAndReady(page, '/pipeline/ingest')
  await page.getByRole('button', { name: /queue job/i }).first().click()
  const contentSelect = page.locator('#pj-content')
  await expect(contentSelect.locator(`option[value="${E2E.contentId}"]`)).toHaveCount(1, { timeout: 20_000 })
  await contentSelect.selectOption(E2E.contentId)
  await page.locator('#pj-type').selectOption('transcode')
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/pipeline/content/') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.locator('form').getByRole('button', { name: /^queue job$/i }).click()
  const res = await post
  expect(res.status()).toBeLessThan(400)
})
