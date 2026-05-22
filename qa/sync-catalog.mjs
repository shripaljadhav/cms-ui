/**
 * Regenerate qa/test-catalog.json from Playwright test titles.
 * Run: node qa/sync-catalog.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const testsDir = path.join(root, 'e2e/tests')

const MODULE_META = {
  AUTH: { module: 'Authentication', route: '/login' },
  DASH: { module: 'Dashboard', route: '/dashboard' },
  JRN: { module: 'Demo journey', route: '/dashboard' },
  CONTENT: { module: 'Content', route: '/content' },
  'CONTENT-DET': { module: 'Content', route: '/content/:id' },
  PLAYBACK: { module: 'Content', route: '/content/:id' },
  RIGHTS: { module: 'Catalog', route: '/catalog/rights' },
  PIPE: { module: 'Pipeline', route: '/pipeline/ingest' },
  COLL: { module: 'Content', route: '/collections' },
  GEO: { module: 'Distribution', route: '/distribution/geo' },
  DRM: { module: 'Distribution', route: '/distribution/drm' },
  LIVE: { module: 'Distribution', route: '/distribution/live' },
  SUBS: { module: 'Monetization', route: '/subscriptions' },
  ADS: { module: 'Monetization', route: '/ads' },
  MOD: { module: 'Operations', route: '/moderation' },
  USERS: { module: 'Operations', route: '/users' },
  TENANT: { module: 'Platform', route: '/platform/tenants' },
  REV: { module: 'Insights', route: '/insights/revenue' },
  DEMO: { module: 'Demo mode', route: '/dashboard' },
  QA: { module: 'QA Hub', route: '/operations/qa' },
}

const JRN_ROUTES = {
  '001': '/dashboard',
  '002': '/content/create',
  '003': '/content',
  '004': '/catalog/rights',
  '005': '/pipeline/ingest',
  '006': '/collections',
  '007': '/distribution/geo',
  '008': '/distribution/drm',
  '009': '/distribution/live',
  '010': '/subscriptions',
  '011': '/ads',
  '012': '/moderation',
  '013': '/users',
  '014': '/platform/tenants',
  '015': '/insights/revenue',
}

function walk(dir, acc = []) {
  for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, ent.name)
    if (ent.isDirectory()) walk(p, acc)
    else if (ent.name.endsWith('.spec.js')) acc.push(p)
  }
  return acc
}

function parseJourneySteps(block) {
  const lines = block
    .split('\n')
    .map((l) => l.replace(/^\s*\*\s?/, '').trim())
    .filter((l) => /^\d+\./.test(l))
  return lines.map((line, i) => {
    const text = line.replace(/^\d+\.\s*/, '')
    return { step: i + 1, action: text, expected: 'Completed in Playwright journey spec' }
  })
}

function parseTests(filePath) {
  const text = fs.readFileSync(filePath, 'utf8')
  const relSpec = path.relative(root, filePath).replace(/\\/g, '/')
  const re = /test\('(TC-[A-Z]+(?:-[A-Z]+)*-\d+):\s*([^']+)'/g
  const out = []
  let m
  while ((m = re.exec(text))) {
    const id = m[1]
    const title = m[2].trim()
    const isApi = id.includes('-API-')
    const isJrn = id.startsWith('TC-JRN-')
    const prefix = id.replace(/^TC-/, '').replace(/-API-\d+$/, '').replace(/-\d+$/, '')
    const metaKey = prefix.includes('CONTENT-DET') ? 'CONTENT-DET' : prefix.split('-')[0]
    let meta = MODULE_META[metaKey] || { module: 'Demo flow', route: '/' }
    if (isJrn) {
      const num = id.replace('TC-JRN-', '')
      meta = { module: 'Demo journey', route: JRN_ROUTES[num] ?? meta.route }
    }

    const before = text.slice(Math.max(0, m.index - 1200), m.index)
    const stepsBlock = before.match(/@steps\s*\n([\s\S]*?)\*\/\s*$/)
    const journeySteps = isJrn && stepsBlock ? parseJourneySteps(stepsBlock[1]) : null

    out.push({
      id,
      module: meta.module,
      feature: title,
      priority: isApi || isJrn ? 'P0' : id.endsWith('-001') ? 'P0' : 'P1',
      route: meta.route,
      automationSpec: relSpec,
      automationStatus: 'automated',
      testType: isApi ? 'api' : isJrn ? 'journey' : 'ui',
      steps: journeySteps?.length
        ? journeySteps
        : isApi
          ? [{ step: 1, action: `Call backend: ${title}`, expected: 'HTTP 2xx; valid JSON body' }]
          : [{ step: 1, action: `Navigate and interact: ${title}`, expected: 'UI reflects API result without fatal error' }],
      expectedResult: isJrn
        ? `Demo journey completed — ${title}`
        : isApi
          ? `API contract satisfied — ${title}`
          : `Screen behavior verified — ${title}`,
      apiEndpoints: isApi ? [title] : [],
    })
  }
  return out
}

const files = walk(testsDir)
const testCases = files.flatMap(parseTests).sort((a, b) => a.id.localeCompare(b.id))

const catalog = {
  version: '3',
  generatedAt: new Date().toISOString().slice(0, 10),
  coverage: {
    smoke: 'Per-screen load and shallow CTA checks (TC-* except JRN)',
    journey: 'End-to-end operator paths — one spec per demo-flow step (TC-JRN-001 … 015)',
  },
  source: {
    type: 'playwright',
    requirements: ['docs/DEMO_FLOW.md', 'docs/DEMO_FLOW_AUDIT.md', 'src/config/demoFlow.js'],
  },
  testCases,
}

fs.writeFileSync(path.join(root, 'qa/test-catalog.json'), `${JSON.stringify(catalog, null, 2)}\n`)
console.log(`Wrote ${testCases.length} test cases to qa/test-catalog.json`)
