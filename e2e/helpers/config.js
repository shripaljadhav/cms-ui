/** Demo-flow E2E credentials and seeded references (see backend/prisma/seed.ts). */
export const E2E = {
  baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
  email: process.env.E2E_EMAIL || 'admin@demo.local',
  password: process.env.E2E_PASSWORD || 'admin123',
  tenantKey: process.env.E2E_TENANT || 'demo',
  contentId: 'CNT-1001',
  contentIdSeries: 'CNT-1001',
  uniqueSuffix: () => `e2e-${Date.now()}`,
}

export function tenantQuery() {
  return `tenant=${encodeURIComponent(E2E.tenantKey)}`
}
