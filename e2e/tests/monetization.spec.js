import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-SUBS-001: Subscriptions page loads plans', async ({ page }) => {
  await gotoAndReady(page, '/subscriptions')
  await waitForApi(page, '/api/monetization/plans')
  await expect(page.getByRole('heading', { name: /subscription/i }).first()).toBeVisible()
})

test('TC-SUBS-002: Entitlement matrix section visible', async ({ page }) => {
  await gotoAndReady(page, '/subscriptions')
  await waitForApi(page, '/api/monetization/entitlements')
  await expect(page.getByText(/entitlement matrix/i).first()).toBeVisible()
})

test('TC-SUBS-003: Create plan form submits', async ({ page }) => {
  await gotoAndReady(page, '/subscriptions')
  await page.getByRole('button', { name: /\+ new plan/i }).click()
  await expect(page.locator('#plan-name')).toBeVisible({ timeout: 10_000 })
  await page.locator('#plan-name').fill(`E2E Plan ${Date.now()}`)
  await page.locator('#plan-price').selectOption({ index: 1 })
  await page.locator('#plan-quality').selectOption({ index: 1 })
  await page.locator('#plan-devices').selectOption({ index: 1 }).catch(() => {})
  await page.locator('#plan-access').selectOption({ index: 1 }).catch(() => {})
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/monetization/plans') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create plan/i }).click()
  expect((await post).status()).toBeLessThan(400)
})

test('TC-SUBS-004: Payment rails section loads', async ({ page }) => {
  await gotoAndReady(page, '/subscriptions')
  await waitForApi(page, '/api/monetization/payment-rails')
  await expect(page.locator('#payment-rails').or(page.getByText(/payment rails/i)).first()).toBeVisible()
})

test('TC-ADS-001: Ad configuration page loads', async ({ page }) => {
  await gotoAndReady(page, '/ads')
  await waitForApi(page, '/api/monetization/ads/scenarios')
  await expect(page.getByRole('heading', { name: /ad configuration/i }).first()).toBeVisible()
})

test('TC-ADS-002: New ad scenario form opens and validates', async ({ page }) => {
  await gotoAndReady(page, '/ads')
  await page.getByRole('button', { name: /^new ad scenario$/i }).click()
  await expect(page.locator('#ad-sc-title')).toBeVisible({ timeout: 10_000 })
  await expect(page.locator('#ad-sc-vast')).toBeVisible()
  await expect(page.getByRole('button', { name: /create scenario/i })).toBeVisible()
})

test('TC-ADS-003: Targeting keys and genre sections', async ({ page }) => {
  await gotoAndReady(page, '/ads')
  await expect(page.getByText(/targeting keys/i).first()).toBeVisible()
  await expect(page.getByText(/genre blacklist/i).first()).toBeVisible()
})
