import {
  BadRequestException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common'
import { spawn } from 'node:child_process'
import fs from 'node:fs/promises'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { parseTestCaseCsv, QA_CSV_TEMPLATE } from './qa-csv'

export type CatalogStep = {
  step: number
  action: string
  expected: string
  actual?: string
}

export type TestCaseRecord = {
  id: string
  name: string
  feature: string
  description?: string
  preconditions?: string
  module: string
  priority: string
  route: string
  automationSpec: string
  automationStatus: string
  testType?: string
  source?: 'sync' | 'manual' | 'upload'
  steps: CatalogStep[]
  expectedResult: string
  actualResult?: string
  status?: string
  correctionNotes?: string
  lastRunStatus?: string
  lastRunError?: string
  lastRunAt?: string
  apiEndpoints?: string[]
}

type OverridesFile = {
  corrections: Record<string, Partial<TestCaseRecord>>
}

@Injectable()
export class QaService {
  private projectRoot(): string {
    if (process.env.QA_PROJECT_ROOT?.trim()) {
      return path.resolve(process.env.QA_PROJECT_ROOT.trim())
    }
    const fromBackendParent = path.resolve(process.cwd(), '..')
    const catalogParent = path.join(fromBackendParent, 'qa', 'test-catalog.json')
    if (existsSync(catalogParent)) return fromBackendParent
    const fromCwd = process.cwd()
    if (existsSync(path.join(fromCwd, 'qa', 'test-catalog.json'))) return fromCwd
    return fromBackendParent
  }

  private catalogPath(): string {
    return path.join(this.projectRoot(), 'qa', 'test-catalog.json')
  }

  private manualPath(): string {
    return path.join(this.projectRoot(), 'qa', 'test-catalog-manual.json')
  }

  private overridesPath(): string {
    return path.join(this.projectRoot(), 'qa', 'test-catalog-overrides.json')
  }

  private reportPath(): string {
    return path.join(this.projectRoot(), 'qa', 'reports', 'latest.json')
  }

  private async readJson<T>(filePath: string): Promise<T | null> {
    try {
      const raw = await fs.readFile(filePath, 'utf8')
      return JSON.parse(raw) as T
    } catch (e: any) {
      if (e?.code === 'ENOENT') return null
      throw e
    }
  }

  private async writeJson(filePath: string, data: unknown) {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, `${JSON.stringify(data, null, 2)}\n`, 'utf8')
  }

  private normalizeCase(tc: Partial<TestCaseRecord> & { id: string }): TestCaseRecord {
    const name = tc.name?.trim() || tc.feature?.trim() || 'Untitled test'
    return {
      id: tc.id,
      name,
      feature: name,
      description: tc.description ?? '',
      preconditions: tc.preconditions ?? '',
      module: tc.module ?? 'Manual',
      priority: tc.priority ?? 'P2',
      route: tc.route ?? '',
      automationSpec: tc.automationSpec ?? '',
      automationStatus: tc.automationStatus ?? 'manual',
      testType: tc.testType ?? (tc.automationStatus === 'automated' ? 'ui' : 'manual'),
      source: tc.source ?? 'sync',
      steps: tc.steps?.length ? tc.steps : [{ step: 1, action: '', expected: '' }],
      expectedResult: tc.expectedResult ?? '',
      actualResult: tc.actualResult ?? '',
      status: tc.status ?? 'not_run',
      correctionNotes: tc.correctionNotes,
      apiEndpoints: tc.apiEndpoints ?? [],
    }
  }

  private applyOverrides(tc: TestCaseRecord, overrides: OverridesFile['corrections'], run?: { status: string; error?: string }) {
    const o = overrides[tc.id] ?? {}
    const merged = { ...tc, ...o, steps: o.steps ?? tc.steps }
    if (o.name) merged.feature = o.name
    if (run) {
      merged.lastRunStatus = run.status
      merged.lastRunError = run.error
      merged.lastRunAt = new Date().toISOString()
      const manualLocked = o.status && o.status !== 'not_run' && !['passed', 'failed', 'skipped'].includes(o.status)
      if (!manualLocked) {
        merged.status =
          run.status === 'passed' ? 'passed' : run.status === 'failed' ? 'failed' : (run.status as string)
        if (!merged.actualResult?.trim()) {
          merged.actualResult =
            run.status === 'passed'
              ? `Playwright passed (${merged.lastRunAt})`
              : run.error?.trim() || `Playwright ${run.status} (${merged.lastRunAt})`
        }
      }
    }
    return merged
  }

  private async persistRunResults(
    results: Array<{ id: string | null; status: string; error?: string }>,
  ) {
    const touched = results.filter((r): r is { id: string; status: string; error?: string } => Boolean(r.id))
    if (!touched.length) return
    const existing = (await this.readJson<OverridesFile>(this.overridesPath())) ?? { corrections: {} }
    const at = new Date().toISOString()
    for (const r of touched) {
      const prev = existing.corrections[r.id] ?? {}
      const manualLocked =
        prev.status && prev.status !== 'not_run' && !['passed', 'failed', 'skipped'].includes(prev.status)
      if (manualLocked) continue
      existing.corrections[r.id] = {
        ...prev,
        status: r.status === 'passed' ? 'passed' : r.status === 'failed' ? 'failed' : r.status,
        actualResult:
          r.status === 'passed'
            ? `Playwright passed (${at})`
            : r.error?.trim() || `Playwright ${r.status} (${at})`,
      }
    }
    await this.writeJson(this.overridesPath(), existing)
  }

  private formatRunMessage(
    report: Awaited<ReturnType<QaService['getLatestRun']>>,
    ok: boolean,
    opts: { suite?: string; testIds?: string[] },
  ): string | undefined {
    const results = report?.results ?? []
    const total = report?.stats?.total ?? 0
    const passed = report?.stats?.passed ?? 0
    const failed = report?.stats?.failed ?? 0
    const passedIds = results.filter((r) => r.status === 'passed' && r.id).map((r) => r.id as string)
    const failedIds = results.filter((r) => r.status === 'failed' && r.id).map((r) => r.id as string)

    if (total === 0 && report?.message) {
      return `${report.message}. Tip: only automated cases with a matching TC-* Playwright test can run. Use "Run smoke" or pick rows with Automation = automated.`
    }

    const idSummary =
      passedIds.length || failedIds.length
        ? ` Status updated for: ${[...passedIds, ...failedIds].join(', ')}.`
        : ''

    if (opts.suite === 'smoke') {
      return `Smoke finished: ${passed} passed, ${failed} failed.${idSummary} Smoke runs TC-DEMO-001…003 only — other rows stay not_run until you run them.`
    }

    if (opts.testIds?.length) {
      const ran = new Set(results.map((r) => r.id).filter(Boolean))
      const missed = opts.testIds.filter((id) => !ran.has(id))
      const missedNote = missed.length ? ` No Playwright match for: ${missed.join(', ')}.` : ''
      if (!ok) {
        return `Finished: ${passed} passed, ${failed} failed (${total} in report).${idSummary}${missedNote}`
      }
      return `All ${passed} selected test(s) passed.${idSummary}${missedNote}`
    }

    if (!ok) {
      return `Finished: ${passed} passed, ${failed} failed (${total} with TC-* in report).${idSummary} See qa/reports/html or run: npm run test:e2e:report`
    }
    return `All ${passed} reported test(s) passed.${idSummary}`
  }

  private async loadAllCases() {
    const synced =
      (await this.readJson<{ testCases: TestCaseRecord[] }>(this.catalogPath()))?.testCases ?? []
    const manual =
      (await this.readJson<{ testCases: TestCaseRecord[] }>(this.manualPath()))?.testCases ?? []
    const byId = new Map<string, TestCaseRecord>()
    for (const tc of synced.map((t) => this.normalizeCase({ ...t, source: 'sync' }))) {
      byId.set(tc.id, tc)
    }
    for (const tc of manual.map((t) => this.normalizeCase({ ...t, source: t.source ?? 'manual' }))) {
      byId.set(tc.id, tc)
    }
    return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id))
  }

  async getCatalog() {
    const catalog = await this.readJson<{
      version: string
      generatedAt: string
      pipeline: Record<string, string>
      source: Record<string, unknown>
    }>(this.catalogPath())

    const overrides =
      (await this.readJson<OverridesFile>(this.overridesPath()))?.corrections ?? {}

    const report = await this.getLatestRunInternal()
    const resultsById = new Map<string, { status: string; error?: string }>()
    if (report?.results) {
      for (const r of report.results) {
        if (r.id) resultsById.set(r.id, r)
      }
    }

    const testCases = (await this.loadAllCases()).map((tc) =>
      this.applyOverrides(tc, overrides, resultsById.get(tc.id)),
    )

    return {
      version: catalog?.version ?? '1',
      generatedAt: catalog?.generatedAt ?? null,
      csvTemplate: QA_CSV_TEMPLATE,
      testCases,
    }
  }

  async createTestCase(body: Partial<TestCaseRecord>) {
    const id = body.id?.trim()
    if (!id) throw new BadRequestException('Test ID is required')
    const normalized = this.normalizeCase({
      ...body,
      id: id.toUpperCase(),
      source: 'manual',
      automationStatus: body.automationSpec ? 'automated' : 'manual',
    })
    const file: { version: string; testCases: TestCaseRecord[] } =
      (await this.readJson<{ version: string; testCases: TestCaseRecord[] }>(this.manualPath())) ?? {
        version: '1',
        testCases: [],
      }
    if (file.testCases.some((t) => t.id === normalized.id)) {
      throw new BadRequestException(`Test ID ${normalized.id} already exists`)
    }
    const synced = (await this.readJson<{ testCases: TestCaseRecord[] }>(this.catalogPath()))?.testCases ?? []
    if (synced.some((t) => t.id === normalized.id)) {
      throw new BadRequestException(`Test ID ${normalized.id} is reserved by synced catalog`)
    }
    file.testCases.push(normalized)
    await this.writeJson(this.manualPath(), file)
    return this.getCatalog()
  }

  async uploadTestCasesCsv(csvText: string) {
    const incoming = parseTestCaseCsv(csvText)
    const file: { version: string; testCases: TestCaseRecord[] } =
      (await this.readJson<{ version: string; testCases: TestCaseRecord[] }>(this.manualPath())) ?? {
        version: '1',
        testCases: [],
      }
    const ids = new Set(file.testCases.map((t) => t.id))
    let added = 0
    let updated = 0
    for (const row of incoming) {
      const normalized = this.normalizeCase({ ...row, source: 'upload' })
      const idx = file.testCases.findIndex((t) => t.id === normalized.id)
      if (idx >= 0) {
        file.testCases[idx] = normalized
        updated++
      } else if (ids.has(normalized.id)) {
        throw new BadRequestException(`Duplicate ID in upload: ${normalized.id}`)
      } else {
        file.testCases.push(normalized)
        ids.add(normalized.id)
        added++
      }
    }
    await this.writeJson(this.manualPath(), file)
    return { added, updated, catalog: await this.getCatalog() }
  }

  async deleteTestCase(id: string) {
    const file = await this.readJson<{ testCases: TestCaseRecord[] }>(this.manualPath())
    if (!file?.testCases?.length) throw new NotFoundException('Manual test case not found')
    const next = file.testCases.filter((t) => t.id !== id)
    if (next.length === file.testCases.length) {
      throw new BadRequestException('Only manual or uploaded test cases can be deleted')
    }
    file.testCases = next
    await this.writeJson(this.manualPath(), file)
    return this.getCatalog()
  }

  async patchTestCase(id: string, body: Partial<TestCaseRecord>) {
    const all = await this.loadAllCases()
    if (!all.some((t) => t.id === id)) throw new NotFoundException('Test case not found')

    const manual = await this.readJson<{ testCases: TestCaseRecord[] }>(this.manualPath())
    if (manual?.testCases?.some((t) => t.id === id)) {
      manual.testCases = manual.testCases.map((t) =>
        t.id === id
          ? this.normalizeCase({
              ...t,
              ...body,
              id,
              name: body.name ?? body.feature ?? t.name,
              source: t.source ?? 'manual',
            })
          : t,
      )
      await this.writeJson(this.manualPath(), manual)
      return this.getCatalog()
    }

    const existing = (await this.readJson<OverridesFile>(this.overridesPath())) ?? { corrections: {} }
    const patch: Partial<TestCaseRecord> = {}
    if (body.name !== undefined) {
      patch.name = body.name
      patch.feature = body.name
    }
    if (body.description !== undefined) patch.description = body.description
    if (body.preconditions !== undefined) patch.preconditions = body.preconditions
    if (body.steps !== undefined) patch.steps = body.steps
    if (body.expectedResult !== undefined) patch.expectedResult = body.expectedResult
    if (body.actualResult !== undefined) patch.actualResult = body.actualResult
    if (body.status !== undefined) patch.status = body.status
    if (body.correctionNotes !== undefined) patch.correctionNotes = body.correctionNotes
    if (body.module !== undefined) patch.module = body.module
    if (body.priority !== undefined) patch.priority = body.priority
    if (body.automationSpec !== undefined) {
      patch.automationSpec = body.automationSpec
      patch.automationStatus = body.automationSpec?.trim() ? 'automated' : 'manual'
    }

    existing.corrections[id] = { ...existing.corrections[id], ...patch }
    await this.writeJson(this.overridesPath(), existing)
    return this.getCatalog()
  }

  private extractTcId(title: string): string | null {
    const m = /^(TC-[A-Z0-9]+(?:-[A-Z0-9]+)*-\d+)/i.exec(String(title || '').trim())
    return m ? m[1].toUpperCase() : null
  }

  private flattenPlaywrightSpecs(
    suites: Array<{
      specs?: Array<{
        title?: string
        tests?: Array<{
          results?: Array<{ status: string; error?: { message?: string } }>
        }>
      }>
      suites?: Array<unknown>
    }> | undefined,
    out: Array<{
      title?: string
      tests?: Array<{
        results?: Array<{ status: string; error?: { message?: string } }>
      }>
    }> = [],
  ) {
    for (const suite of suites ?? []) {
      const s = suite as {
        specs?: Array<{
          title?: string
          tests?: Array<{
            results?: Array<{ status: string; error?: { message?: string } }>
          }>
        }>
        suites?: typeof suites
      }
      for (const spec of s.specs ?? []) out.push(spec)
      this.flattenPlaywrightSpecs(s.suites as typeof suites, out)
    }
    return out
  }

  private async getLatestRunInternal() {
    const report = await this.readJson<{
      stats?: { expected: number; unexpected: number; skipped: number; duration: number }
      suites?: Array<{
        specs?: Array<{
          title?: string
          tests?: Array<{
            results?: Array<{ status: string; error?: { message?: string } }>
          }>
        }>
        suites?: Array<unknown>
      }>
    }>(this.reportPath())

    if (!report?.suites?.length) {
      const errMsg = Array.isArray((report as { errors?: { message?: string }[] })?.errors)
        ? (report as { errors: { message?: string }[] }).errors
            .map((e) => e.message)
            .filter(Boolean)
            .join('; ')
        : ''
      if (errMsg) {
        return {
          ranAt: new Date().toISOString(),
          stats: { total: 0, passed: 0, failed: 0, skipped: 0, durationMs: report?.stats?.duration ?? 0 },
          results: [],
          message: errMsg,
          failed: true,
        }
      }
      return null
    }

    const results: Array<{ id: string | null; title: string; status: string; error?: string; finishedAt: string }> =
      []

    for (const spec of this.flattenPlaywrightSpecs(report.suites)) {
      const title = spec.title ?? ''
      const id = this.extractTcId(title)
      if (!id) continue
      const test = spec.tests?.[0]
      const last = test?.results?.[test.results.length - 1]
      const status = last?.status ?? 'unknown'
      results.push({
        id,
        title,
        status,
        error: last?.error?.message,
        finishedAt: new Date().toISOString(),
      })
    }

    const passed = results.filter((r) => r.status === 'passed').length
    const failed = results.filter((r) => r.status === 'failed').length
    const skipped = results.filter((r) => r.status === 'skipped').length

    return {
      ranAt: new Date().toISOString(),
      stats: {
        total: results.length,
        passed,
        failed,
        skipped,
        durationMs: report.stats?.duration ?? 0,
      },
      results,
      rawPath: 'qa/reports/latest.json',
    }
  }

  async getLatestRun() {
    const run = await this.getLatestRunInternal()
    if (!run) {
      return {
        ranAt: null,
        stats: { total: 0, passed: 0, failed: 0, skipped: 0, durationMs: 0 },
        results: [],
        message: 'No run yet. Execute tests from QA hub.',
      }
    }
    return run
  }

  private spawnPlaywright(args: string[], timeoutMs: number) {
    const root = this.projectRoot()
    const configFile = path.join(root, 'e2e/playwright.config.js')
    return new Promise<{ ok: boolean; exitCode: number; stderr: string }>((resolve, reject) => {
      const child = spawn(
        'npx',
        ['playwright', 'test', `--config=${configFile}`, '--workers=1', ...args],
        {
          cwd: root,
          env: {
            ...process.env,
            E2E_BASE_URL: process.env.E2E_BASE_URL || 'http://127.0.0.1:5173',
            E2E_EMAIL: process.env.E2E_EMAIL || 'admin@demo.local',
            E2E_PASSWORD: process.env.E2E_PASSWORD || 'admin123',
            CI: '1',
          },
          shell: process.platform === 'win32',
        },
      )

      let stderr = ''
      child.stderr?.on('data', (d) => {
        stderr += String(d)
      })

      const timeout = setTimeout(() => {
        child.kill('SIGTERM')
        const mins = Math.round(timeoutMs / 60000)
        reject(new BadRequestException(`E2E run timed out after ${mins} minutes`))
      }, timeoutMs)

      child.on('close', (code) => {
        clearTimeout(timeout)
        resolve({ ok: code === 0, exitCode: code ?? 1, stderr })
      })

      child.on('error', (err) => {
        clearTimeout(timeout)
        reject(
          new ServiceUnavailableException(
            `Could not start Playwright. From project root run: npm install && npx playwright install chromium. ${err.message}`,
          ),
        )
      })
    })
  }

  async executeRun(opts: { suite?: string; testIds?: string[] } = {}) {
    if (process.env.QA_RUN_DISABLED === '1') {
      throw new ServiceUnavailableException('QA test execution is disabled on this server (QA_RUN_DISABLED=1)')
    }

    const args: string[] = []
    if (opts.suite === 'smoke') args.push('demo-flow.spec.js')
    if (opts.testIds?.length) {
      const escaped = opts.testIds.map((id) => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      args.push('--grep', `^(${escaped.join('|')}):`)
    }

    const timeoutMs = opts.testIds?.length
      ? 5 * 60 * 1000
      : opts.suite === 'smoke'
        ? 8 * 60 * 1000
        : 90 * 60 * 1000

    const { ok, exitCode, stderr } = await this.spawnPlaywright(args, timeoutMs)
    const report = await this.getLatestRun()
    if (report?.results?.length) {
      await this.persistRunResults(report.results)
    }
    const catalog = await this.getCatalog()
    const message = this.formatRunMessage(report, ok, opts)

    return {
      ok,
      exitCode,
      report,
      catalog,
      stderr: stderr.slice(-2000) || undefined,
      message,
    }
  }

  async executeTestCase(id: string) {
    const all = await this.loadAllCases()
    const tc = all.find((t) => t.id === id)
    if (!tc) throw new NotFoundException('Test case not found')
    if (tc.automationStatus !== 'automated' || !tc.automationSpec) {
      throw new BadRequestException(
        'This case has no linked Playwright spec. Set automation spec path or run manually and update status.',
      )
    }
    return this.executeRun({ testIds: [id] })
  }

  getCsvTemplate() {
    return QA_CSV_TEMPLATE
  }
}
