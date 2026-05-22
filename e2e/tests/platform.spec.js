import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-TENANT-001: Organizations page loads tenants', async ({ page }) => {
  await gotoAndReady(page, '/platform/tenants')
  await waitForApi(page, '/api/platform/tenants')
  await expect(page.getByRole('heading', { name: /organization/i }).first()).toBeVisible()
})

test('TC-TENANT-002: Add organization opens provision modal', async ({ page }) => {
  await gotoAndReady(page, '/platform/tenants')
  await page.getByRole('button', { name: /add organization/i }).click()
  await expect(page.locator('#provision-tenant-key')).toBeVisible()
  await expect(page.locator('#provision-tenant-name')).toBeVisible()
})

test('TC-TENANT-003: Manage demo tenant dialog', async ({ page }) => {
  await gotoAndReady(page, '/platform/tenants')
  const manage = page.getByRole('button', { name: /manage|edit/i }).filter({ hasText: /demo/i }).first()
  if (await manage.isVisible().catch(() => false)) {
    await manage.click()
    await expect(page.getByText(/branding|domain|quota/i).first()).toBeVisible({ timeout: 15_000 })
  }
})
