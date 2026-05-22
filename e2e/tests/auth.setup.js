import { test as setup, expect } from '@playwright/test'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const authFile = path.join(__dirname, '../.auth/user.json')

const email = process.env.E2E_EMAIL || 'admin@demo.local'
const password = process.env.E2E_PASSWORD || 'admin123'

setup('authenticate', async ({ page }) => {
  await page.goto('/login')
  await page.locator('#login-email').fill(email)
  await page.locator('#login-password').fill(password)
  await page.getByRole('button', { name: /sign in to dashboard/i }).click()
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 30_000 })
  await page.context().storageState({ path: authFile })
})
