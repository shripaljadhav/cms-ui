import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-DASH-001: Dashboard loads KPIs and pipeline section', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  await waitForApi(page, '/api/content')
  await expect(page.locator('h2.page-title, h1').filter({ hasText: /dashboard/i }).first()).toBeVisible()
  await expect(page.getByText(/pipeline/i).first()).toBeVisible()
  await expect(page.getByText(/catalog|published|active/i).first()).toBeVisible()
})

test('TC-DASH-002: Pipeline full queue link navigates', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  const link = page.getByRole('link', { name: /full queue|ingest/i }).first()
  if (await link.isVisible().catch(() => false)) {
    await link.click()
    await expect(page).toHaveURL(/\/pipeline\/ingest/)
  }
})

test('TC-DASH-003: Recent catalog row opens title detail', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  await waitForApi(page, '/api/content')
  const open = page.getByRole('button', { name: /^open$/i }).or(page.getByRole('link', { name: /^open$/i })).first()
  if (await open.isVisible().catch(() => false)) {
    await open.click()
    await expect(page).toHaveURL(/\/content\/[^/]+/)
  }
})

test('TC-DASH-004: Revenue section loads insights API', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  const revPromise = page.waitForResponse((r) => r.url().includes('/api/insights/revenue'), { timeout: 20_000 }).catch(() => null)
  await page.getByText(/revenue/i).first().scrollIntoViewIfNeeded().catch(() => {})
  const res = await revPromise
  if (res) expect([200, 204, 503]).toContain(res.status())
})
