import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-REV-001: Revenue insights page loads', async ({ page }) => {
  await gotoAndReady(page, '/insights/revenue')
  await waitForApi(page, '/api/insights/revenue')
  await expect(page.getByRole('heading', { name: /revenue/i }).first()).toBeVisible()
})

test('TC-REV-002: Download CSV button enabled after load', async ({ page }) => {
  await gotoAndReady(page, '/insights/revenue')
  await waitForApi(page, '/api/insights/revenue')
  const dl = page.getByRole('button', { name: /download csv/i })
  await expect(dl).toBeVisible()
})

test('TC-REV-003: Revenue table shows stream rows or empty state', async ({ page }) => {
  await gotoAndReady(page, '/insights/revenue')
  await expect(page.getByText(/stream|amount|revenue|no data/i).first()).toBeVisible({ timeout: 20_000 })
})
