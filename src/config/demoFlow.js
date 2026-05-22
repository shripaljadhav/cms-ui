/** localStorage key for “Demo flow only” sidebar filter */
export const DEMO_FLOW_ONLY_STORAGE_KEY = 'ott-cms-demo-flow-only'

/**
 * Ordered steps for a live demo (sidebar checklist when demo mode is on).
 * Each step maps to real API-backed screens.
 */
export const demoFlowSteps = [
  { order: 1, label: 'Dashboard', path: '/dashboard', note: 'Live KPIs from content, pipeline, revenue API' },
  { order: 2, label: 'Create title', path: '/content/create', note: 'Metadata → mezzanine → ads (upload/bind) → processing' },
  { order: 3, label: 'Content library', path: '/content', note: 'Open title → edit, publish, playback preview' },
  { order: 4, label: 'Rights & windows', path: '/catalog/rights', note: 'License window CRUD + CSV import' },
  { order: 5, label: 'Pipeline jobs', path: '/pipeline/ingest', note: 'Job list per title; retry on processing page' },
  { order: 6, label: 'Product catalogue', path: '/product-catalogue', note: 'Packs + entitlements before merchandising (who can watch)' },
  { order: 7, label: 'App rails', path: '/collections', note: 'HOME/live surfaces; published VOD + active channels only on live rails' },
  { order: 8, label: 'Geo policy', path: '/distribution/geo', note: 'Region / VPN rules for playback' },
  { order: 9, label: 'DRM policies', path: '/distribution/drm', note: 'Playback protection mapping' },
  { order: 10, label: 'Live & EPG', path: '/distribution/live', note: 'Create channels, then place on live/mixed rails' },
  { order: 11, label: 'Advertising', path: '/ads', note: 'Scenarios, creatives, targeting, genre rules, and tenant defaults' },
  { order: 12, label: 'Moderation', path: '/moderation', note: 'Queue + case workflow' },
  { order: 13, label: 'Users', path: '/users', note: 'Invite user + role assignment' },
  { order: 14, label: 'Organizations', path: '/platform/tenants', note: 'Tenant / branding / domains' },
  { order: 15, label: 'Revenue export', path: '/insights/revenue', note: 'CSV from insights API' },
]

/** Nav targets shown when “Demo flow only” is checked (derived from `demoFlowSteps`). */
export const demoFlowNavTargets = new Set([
  ...demoFlowSteps.map((step) => step.path),
  '/ads', // tenant ad creative library (used with create wizard + catalogue)
])

/** Paths excluded from demo-only nav (stub, read-only shell, or fake KPIs). */
export const nonDemoNavTargets = new Set([
  '/notifications',
  '/catalog/localization',
  '/catalog/bundles',
  '/catalog/lifecycle',
  '/analytics',
  '/insights/qoe',
  '/operations/rbac',
  '/compliance/regional',
  '/platform/integrations',
  '/platform/partners',
  '/discovery',
  '/ai/ops',
  '/accessibility',
])

export function readDemoFlowOnlyPreference() {
  try {
    return localStorage.getItem(DEMO_FLOW_ONLY_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

export function writeDemoFlowOnlyPreference(enabled) {
  try {
    localStorage.setItem(DEMO_FLOW_ONLY_STORAGE_KEY, enabled ? '1' : '0')
  } catch {
    /* ignore */
  }
}

function navItemPath(to) {
  return to.split('#')[0]
}

export function isDemoFlowNavItem(item) {
  const path = navItemPath(item.to)
  if (nonDemoNavTargets.has(path)) return false
  return demoFlowNavTargets.has(path) || demoFlowNavTargets.has(item.to)
}

/** Title detail, processing, episodes, live event detail — part of demo when viewing an asset. */
export function isDemoFlowRoute(pathname) {
  if (demoFlowNavTargets.has(pathname)) return true
  if (/^\/content\/[^/]+$/.test(pathname)) return true
  if (/^\/content\/[^/]+\/(episodes|processing)$/.test(pathname)) return true
  if (/^\/distribution\/live-events\/[^/]+$/.test(pathname)) return true
  if (/^\/compliance\/india\/(gro|officers)$/.test(pathname)) return true
  return false
}

export function filterNavSectionsForDemo(sections, demoOnly) {
  if (!demoOnly) return sections
  return sections
    .map((section) => {
      if (section.id === 'current-asset') return section
      const items = section.items.filter((item) => isDemoFlowNavItem(item))
      if (items.length === 0) return null
      return { ...section, items }
    })
    .filter(Boolean)
}
