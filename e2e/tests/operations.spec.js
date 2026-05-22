import { test, expect } from '@playwright/test'
import { gotoAndReady, waitForApi } from '../helpers/ui.js'

test('TC-MOD-001: Moderation queue loads', async ({ page }) => {
  await gotoAndReady(page, '/moderation')
  await waitForApi(page, '/api/moderation/queue')
  await expect(page.locator('#moderation-review-queue').or(page.getByText(/review queue/i)).first()).toBeVisible()
})

test('TC-MOD-002: New case form creates case', async ({ page }) => {
  await gotoAndReady(page, '/moderation')
  await page.getByRole('button', { name: /new case/i }).click()
  await page.locator('#mod-case-title').fill(`E2E Mod ${Date.now()}`)
  await page.locator('#mod-case-reason').fill('Policy review automation')
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/moderation/cases') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /create case/i }).click()
  expect((await post).status()).toBeLessThan(400)
})

test('TC-MOD-003: Export queue control', async ({ page }) => {
  await gotoAndReady(page, '/moderation')
  await expect(page.getByRole('button', { name: /export queue/i })).toBeVisible()
})

test('TC-USERS-001: User management loads roster', async ({ page }) => {
  await gotoAndReady(page, '/users')
  await waitForApi(page, '/api/iam/users')
  await expect(page.getByRole('heading', { name: /user management/i }).first()).toBeVisible()
})

test('TC-USERS-002: Invite form fields present', async ({ page }) => {
  await gotoAndReady(page, '/users')
  await expect(page.locator('#inv-email')).toBeVisible()
  await expect(page.locator('#inv-role')).toBeVisible()
})

test('TC-USERS-003: Role dropdown on existing user', async ({ page }) => {
  await gotoAndReady(page, '/users')
  await waitForApi(page, '/api/iam/users')
  const roleSelect = page.locator('table select, .roster select').first()
  await expect(roleSelect.or(page.getByText(/admin@demo/i)).first()).toBeVisible({ timeout: 15_000 })
})

test('TC-USERS-004: Invite user form submits to IAM API', async ({ page }) => {
  await gotoAndReady(page, '/users')
  await waitForApi(page, '/api/iam/roles')
  const email = `e2e-invite-${Date.now()}@demo.local`
  await page.locator('#inv-email').fill(email)
  await page.locator('#inv-role').selectOption({ index: 0 })
  const post = page.waitForResponse(
    (r) => r.url().includes('/api/iam/users/invite') && r.request().method() === 'POST',
    { timeout: 30_000 },
  )
  await page.getByRole('button', { name: /send invite/i }).click()
  expect((await post).status()).toBeLessThan(400)
})
