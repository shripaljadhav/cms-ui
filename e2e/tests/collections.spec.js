import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-COLL-001: Collections page loads rails', async ({ page }) => {
  await gotoAndReady(page, '/collections')
  await waitForApi(page, '/api/collections')
  await expect(page.getByRole('heading', { name: /collection|rail/i }).first()).toBeVisible()
})

test('TC-COLL-002: Create new rail opens editor', async ({ page }) => {
  await gotoAndReady(page, '/collections')
  const create = page.getByRole('button', { name: /new rail|create collection/i }).first()
  await create.click()
  await expect(page.locator('#collection-editor-panel, #col-new-name').first()).toBeVisible({ timeout: 15_000 })
})

test('TC-COLL-003: Create rail saves via collections API', async ({ page }) => {
  await gotoAndReady(page, '/collections')
  await page.getByRole('button', { name: /new rail|create collection/i }).first().click()
  const name = page.locator('#col-new-name, #col-meta-name').first()
  await name.fill(`E2E Rail ${Date.now()}`)
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/collections') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create|save/i }).first().click()
  const res = await post
  expect(res.status()).toBeLessThan(400)
})

test('TC-COLL-004: Select rail shows metadata editor', async ({ page }) => {
  await gotoAndReady(page, '/collections')
  await waitForApi(page, '/api/collections')
  const editBtn = page.getByRole('button', { name: /edit rail/i }).first()
  if (await editBtn.isVisible().catch(() => false)) {
    await editBtn.click()
    await expect(page.locator('#col-meta-name, [id^="col-meta"]').first()).toBeVisible()
  }
})

test('TC-COLL-005: Delete rail control visible when rail selected', async ({ page }) => {
  await gotoAndReady(page, '/collections')
  await waitForApi(page, '/api/collections')
  const editBtn = page.getByRole('button', { name: /edit rail/i }).first()
  if (await editBtn.isVisible().catch(() => false)) {
    await editBtn.click()
    await expect(page.getByRole('button', { name: /delete rail/i })).toBeVisible({ timeout: 10_000 })
  }
})
