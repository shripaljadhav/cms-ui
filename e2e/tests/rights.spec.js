import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-RIGHTS-001: Rights page loads list from API', async ({ page }) => {
  await gotoAndReady(page, '/catalog/rights')
  await waitForApi(page, '/api/rights-windows')
  await expect(page.getByRole('heading', { name: /rights/i }).first()).toBeVisible()
})

test('TC-RIGHTS-002: Add window form creates via API', async ({ page }) => {
  await gotoAndReady(page, '/catalog/rights')
  await page.locator('#add-rights-window').click().catch(() => page.getByRole('button', { name: /add window/i }).click())
  await page.locator('#rw-region').fill('APAC')
  await page.locator('#rw-start').fill('2026-06-01T10:00')
  await page.locator('#rw-tier').selectOption({ index: 1 }).catch(() => {})
  const create = page.waitForResponse(
    (r) => r.url().includes('/api/rights-windows') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create window/i }).click()
  const res = await create
  expect(res.status()).toBeLessThan(400)
})

test('TC-RIGHTS-003: CSV import control visible', async ({ page }) => {
  await gotoAndReady(page, '/catalog/rights')
  await expect(page.getByRole('button', { name: /import csv/i })).toBeVisible()
})

test('TC-RIGHTS-004: Refresh reloads rights list', async ({ page }) => {
  await gotoAndReady(page, '/catalog/rights')
  const reload = page.waitForResponse((r) => r.url().includes('/api/rights-windows') && r.request().method() === 'GET')
  await page.getByRole('button', { name: /refresh/i }).click()
  await reload
})
