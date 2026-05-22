import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-QA-001: QA hub loads catalog', async ({ page }) => {
  await gotoAndReady(page, '/operations/qa')
  await waitForApi(page, '/api/qa/catalog')
  await expect(page.locator('h1.topbar-title')).toHaveText(/test management/i)
  await expect(page.getByText(/TC-AUTH|TC-DASH/i).first()).toBeVisible({ timeout: 15_000 })
})

test('TC-QA-002: Open test case editor', async ({ page }) => {
  await gotoAndReady(page, '/operations/qa')
  await waitForApi(page, '/api/qa/catalog')
  await page.getByRole('button', { name: /^edit$/i }).first().click()
  await expect(page.getByRole('heading', { name: /edit TC-/i })).toBeVisible()
  await expect(page.getByText(/^steps$/i)).toBeVisible()
})

test('TC-QA-003: CSV template and upload controls', async ({ page }) => {
  await gotoAndReady(page, '/operations/qa')
  await expect(page.getByRole('button', { name: /csv template/i })).toBeVisible()
  await expect(page.getByRole('button', { name: /upload csv/i })).toBeVisible()
})
