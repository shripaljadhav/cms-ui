import { test, expect } from '@playwright/test'
import { gotoAndReady } from '../helpers/ui.js'

const DEMO_FLOW_ONLY_STORAGE_KEY = 'ott-cms-demo-flow-only'

test('TC-DEMO-001: Demo flow only toggle filters sidebar', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  const checkbox = page.getByRole('checkbox', { name: /demo flow only/i })
  await checkbox.check()
  await expect(page.getByRole('link', { name: /^analytics$/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /dashboard/i })).toBeVisible()
  await checkbox.uncheck()
})

test('TC-DEMO-002: Demo mode hides non-demo nav targets', async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, '1'), DEMO_FLOW_ONLY_STORAGE_KEY)
  await gotoAndReady(page, '/dashboard')
  await expect(page.getByRole('link', { name: /integrations/i })).toHaveCount(0)
  await expect(page.getByRole('link', { name: /collections|app rails/i }).first()).toBeVisible()
})

test('TC-DEMO-003: Demo sidebar links reach key modules (SPA nav)', async ({ page }) => {
  await gotoAndReady(page, '/dashboard')
  await page.getByRole('checkbox', { name: /demo flow only/i }).check()

  const sidebarTargets = [
    { name: /^create$/i, url: /\/content\/create/ },
    { name: /^library$/i, url: /\/content$/ },
    { name: /^rights$/i, url: /\/catalog\/rights/ },
    { name: /^ingest$/i, url: /\/pipeline\/ingest/ },
    { name: /^collections$/i, url: /\/collections/ },
    { name: /^geo policy$/i, url: /\/distribution\/geo/ },
    { name: /^drm$/i, url: /\/distribution\/drm/ },
    { name: /^live & epg$/i, url: /\/distribution\/live/ },
    { name: /^product catalogue$/i, url: /\/product-catalogue/ },
    { name: /^advertising$/i, url: /\/ads/ },
    { name: /^moderation$/i, url: /\/moderation/ },
    { name: /^users$/i, url: /\/users/ },
    { name: /^organizations$/i, url: /\/platform\/tenants/ },
    { name: /^revenue$/i, url: /\/insights\/revenue/ },
  ]

  for (const { name, url } of sidebarTargets) {
    const link = page.getByRole('link', { name }).first()
    await expect(link).toBeVisible({ timeout: 10_000 })
    await link.click()
    await expect(page).toHaveURL(url, { timeout: 20_000 })
    await expect(page).not.toHaveURL(/\/login/)
  }
})
