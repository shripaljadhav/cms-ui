import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-GEO-001: Geo policy page loads', async ({ page }) => {
  await gotoAndReady(page, '/distribution/geo')
  await waitForApi(page, '/api/distribution/geo')
  await expect(page.getByRole('heading', { name: /geo/i }).first()).toBeVisible()
})

test('TC-GEO-002: Create geo rule via form', async ({ page }) => {
  await gotoAndReady(page, '/distribution/geo')
  await page.getByRole('button', { name: /add rule/i }).click()
  await page.locator('#geo-rule').fill(`E2E Rule ${Date.now()}`)
  await page.locator('#geo-match').fill('country:IN')
  await page.locator('#geo-action').fill('block')
  await page.locator('#geo-vpn').fill('strict')
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/distribution/geo') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create rule/i }).click()
  expect((await post).status()).toBeLessThan(400)
})

test('TC-DRM-001: DRM page loads', async ({ page }) => {
  await gotoAndReady(page, '/distribution/drm')
  await waitForApi(page, '/api/distribution/drm')
  await expect(page.getByRole('heading', { name: /drm/i }).first()).toBeVisible()
})

test('TC-DRM-002: Add DRM profile form submits', async ({ page }) => {
  await gotoAndReady(page, '/distribution/drm')
  await page.getByRole('button', { name: /add drm profile/i }).click()
  await page.locator('#drm-label').fill(`E2E DRM ${Date.now()}`)
  await page.locator('#drm-devices').fill('web,mobile')
  await page.locator('#drm-policy').fill('L3')
  await page.locator('#drm-status').selectOption({ label: /on|active/i }).catch(() => {})
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/distribution/drm') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create profile/i }).click()
  expect((await post).status()).toBeLessThan(400)
})

test('TC-LIVE-001: Live & EPG page loads channels', async ({ page }) => {
  await gotoAndReady(page, '/distribution/live')
  await waitForApi(page, '/api/distribution/live/channels')
  await expect(page.getByRole('heading', { name: /live|epg/i }).first()).toBeVisible()
})

test('TC-LIVE-002: Create channel via API', async ({ page }) => {
  await gotoAndReady(page, '/distribution/live')
  await page.getByRole('button', { name: /create channel/i }).click()
  await page.locator('#live-name').fill(`E2E Channel ${Date.now()}`)
  await page.locator('#live-type').fill('linear')
  await page.locator('#live-epg').fill(`epg-e2e-${Date.now()}`)
  await page.locator('#live-ad').fill('2')
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/distribution/live/channels') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create channel/i }).last().click()
  expect((await post).status()).toBeLessThan(400)
})
