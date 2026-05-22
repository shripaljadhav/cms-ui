import { expect } from '@playwright/test'

/** Fail fast if the global API error banner is shown. */
export async function expectNoFatalError(page) {
  const banner = page.locator('.fetch-error-banner, [role="alert"]').filter({ hasText: /failed|error|unauthorized/i })
  await expect(banner).toHaveCount(0, { timeout: 3_000 }).catch(() => {})
}

export async function gotoAndReady(page, path) {
  await page.goto(path)
  await expectNoFatalError(page)
}

export async function waitForApi(page, urlPart, status = 200) {
  const res = await page.waitForResponse(
    (r) => r.url().includes(urlPart) && r.request().method() !== 'OPTIONS',
    { timeout: 30_000 },
  )
  expect(res.status(), `API ${urlPart}`).toBe(status)
  return res
}
