import { expect } from '@playwright/test'
import { E2E } from './config.js'

export function uniqueLabel(prefix) {
  return `${prefix} ${E2E.uniqueSuffix()}`
}

/** Wait for a matching API response and assert HTTP success. */
export async function waitApiSuccess(page, predicate, label = 'API') {
  const res = await page.waitForResponse(
    (r) => predicate(r) && r.request().method() !== 'OPTIONS',
    { timeout: 45_000 },
  )
  expect(res.status(), label).toBeLessThan(400)
  return res
}

export async function expectKpiValue(page, label) {
  const card = page.locator('.kpi-card').filter({ has: page.getByText(label, { exact: false }) })
  await expect(card.first()).toBeVisible()
  await expect(card.first().locator('.card-value')).not.toHaveText('—', { timeout: 25_000 })
}

export async function acceptNextDialog(page) {
  page.once('dialog', (d) => d.accept())
}
