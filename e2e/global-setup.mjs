/**
 * Ensures demo seed data (CNT-1001, etc.) exists before UI journey tests.
 */
import { execSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { E2E } from './helpers/config.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const ROOT = path.resolve(__dirname, '..')
const API_BASE = (process.env.E2E_API_URL || process.env.E2E_BASE_URL || 'http://127.0.0.1:5173').replace(
  /\/$/,
  '',
)

async function seedExists() {
  try {
    const loginRes = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        email: E2E.email,
        password: E2E.password,
        tenantKey: E2E.tenantKey,
      }),
    })
    if (!loginRes.ok) return false
    const { accessToken, token } = await loginRes.json()
    const bearer = accessToken || token
    if (!bearer) return false

    const contentRes = await fetch(`${API_BASE}/api/content/${E2E.contentId}?tenant=${encodeURIComponent(E2E.tenantKey)}`, {
      headers: {
        Authorization: `Bearer ${bearer}`,
        'x-tenant-key': E2E.tenantKey,
        Accept: 'application/json',
      },
    })
    return contentRes.ok
  } catch {
    return false
  }
}

export default async function globalSetup() {
  if (await seedExists()) {
    console.log('[e2e] Seed content present:', E2E.contentId)
    return
  }
  console.log('[e2e] Seed missing — running backend db:seed …')
  execSync('npm run db:seed', {
    cwd: path.join(ROOT, 'backend'),
    stdio: 'inherit',
    env: { ...process.env },
  })
  if (!(await seedExists())) {
    throw new Error(`Seed still missing after db:seed (expected ${E2E.contentId})`)
  }
  console.log('[e2e] Seed ready')
}
