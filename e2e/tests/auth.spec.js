import { test, expect } from '@playwright/test'

test.use({ storageState: { cookies: [], origins: [] } })

test('TC-AUTH-001: Sign in with valid credentials', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#login-email').fill('admin@demo.local')
  await page.locator('#login-password').fill('admin123')
  const loginReq = page.waitForResponse((r) => r.url().includes('/api/auth/login') && r.request().method() === 'POST')
  await page.getByRole('button', { name: /sign in to dashboard/i }).click()
  const res = await loginReq
  expect(res.status()).toBeLessThan(400)
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 })
})

test('TC-AUTH-002: Invalid password shows error', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#login-email').fill('admin@demo.local')
  await page.locator('#login-password').fill('wrong-password-xyz')
  await page.getByRole('button', { name: /sign in to dashboard/i }).click()
  await expect(page.getByText(/invalid|incorrect|failed|password/i).first()).toBeVisible({ timeout: 10_000 })
  await expect(page).toHaveURL(/\/login/)
})
