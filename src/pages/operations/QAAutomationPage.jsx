import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import QaTestCaseEditor from '../../components/operations/QaTestCaseEditor'
import { getApiErrorMessage } from '../../lib/api'
import {
  createQaTestCase,
  deleteQaTestCase,
  fetchQaCatalog,
  fetchQaCsvTemplate,
  fetchQaLatestRun,
  patchQaTestCase,
  runQaTestCase,
  runQaTests,
  uploadQaTestCasesCsv,
} from '../../lib/qaApi'

function statusChip(status) {
  const s = String(status ?? '').toLowerCase()
  if (s === 'passed' || s === 'manual_pass') return 'status-chip active'
  if (s === 'failed' || s === 'manual_fail') return 'status-chip failed'
  if (s === 'skipped' || s === 'blocked') return 'status-chip review'
  return 'status-chip'
}

function displayStatus(tc, lastRunById) {
  const lr = lastRunById?.get(tc.id)
  if (lr?.status) {
    if (lr.status === 'passed') return 'passed'
    if (lr.status === 'failed') return 'failed'
    if (lr.status === 'skipped') return 'skipped'
    return lr.status
  }
  if (tc.lastRunStatus && tc.status === 'not_run') return tc.lastRunStatus
  return tc.status ?? tc.lastRunStatus ?? 'not_run'
}

function displayActual(tc, lastRunById) {
  const lr = lastRunById?.get(tc.id)
  if (lr?.error?.trim()) return lr.error.trim()
  return tc.actualResult?.trim() || ''
}

function downloadText(filename, text, mime = 'text/plain') {
  const blob = new Blob([text], { type: mime })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = filename
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function QAAutomationPage() {
  const [catalog, setCatalog] = useState(null)
  const [run, setRun] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [runBusy, setRunBusy] = useState(false)
  const [runError, setRunError] = useState(null)
  const [runNotice, setRunNotice] = useState(null)
  const [selected, setSelected] = useState(() => new Set())
  const [editorOpen, setEditorOpen] = useState(false)
  const [editorCase, setEditorCase] = useState(null)
  const [editorNew, setEditorNew] = useState(false)
  const [saveBusy, setSaveBusy] = useState(false)
  const [uploadBusy, setUploadBusy] = useState(false)
  const [lastRunFilter, setLastRunFilter] = useState(false)
  const uploadRef = useRef(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const [cat, latest] = await Promise.all([fetchQaCatalog({ signal }), fetchQaLatestRun({ signal })])
      if (signal?.aborted) return
      setCatalog(cat)
      setRun(latest)
    } catch (e) {
      if (e?.name === 'AbortError') return
      setError(getApiErrorMessage(e))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const testCases = catalog?.testCases ?? []

  const lastRunById = useMemo(() => {
    const m = new Map()
    for (const r of run?.results ?? []) {
      if (r.id) m.set(r.id, r)
    }
    return m
  }, [run])

  const visibleCases = useMemo(() => {
    if (!lastRunFilter) return testCases
    return testCases.filter((tc) => lastRunById.has(tc.id))
  }, [testCases, lastRunFilter, lastRunById])

  const stats = useMemo(() => {
    const r = run?.stats ?? { total: 0, passed: 0, failed: 0, skipped: 0 }
    return { ...r, catalogTotal: testCases.length }
  }, [run, testCases])

  const toggleSelect = (id) => {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const onRun = async (opts) => {
    if (opts.testIds?.length === 0) {
      setRunError('Select at least one automated test case (checkbox), or use Run smoke / Run all.')
      return
    }
    setRunError(null)
    setRunNotice(null)
    setRunBusy(true)
    try {
      const body =
        opts.testIds?.length > 0
          ? { suite: 'all', testIds: opts.testIds }
          : { suite: opts.suite ?? 'all' }
      const res = await runQaTests(body)
      setRun(res.report ?? null)
      if (res.catalog) setCatalog(res.catalog)
      if (res.message) {
        if (res.ok) setRunNotice(res.message)
        else setRunError(res.message)
      }
      if (res.report?.results?.length) setLastRunFilter(true)
      if (!res.catalog) await load(undefined)
      else {
        const latest = await fetchQaLatestRun()
        setRun(latest)
      }
    } catch (e) {
      setRunError(getApiErrorMessage(e))
    } finally {
      setRunBusy(false)
    }
  }

  const onRunOne = async (tc) => {
    setRunError(null)
    setRunBusy(true)
    try {
      const res = await runQaTestCase(tc.id)
      setRun(res.report ?? null)
      if (res.catalog) setCatalog(res.catalog)
      if (res.report?.results?.length) setLastRunFilter(true)
      if (!res.catalog) await load(undefined)
      else {
        const latest = await fetchQaLatestRun()
        setRun(latest)
      }
    } catch (e) {
      setRunError(getApiErrorMessage(e))
    } finally {
      setRunBusy(false)
    }
  }

  const openNew = () => {
    setEditorCase(null)
    setEditorNew(true)
    setEditorOpen(true)
  }

  const openEdit = (tc) => {
    setEditorCase(tc)
    setEditorNew(false)
    setEditorOpen(true)
  }

  const onSaveEditor = async (payload) => {
    setSaveBusy(true)
    setRunError(null)
    try {
      const updated = editorNew
        ? await createQaTestCase(payload)
        : await patchQaTestCase(payload.id, payload)
      setCatalog(updated)
      setEditorOpen(false)
    } catch (e) {
      setRunError(getApiErrorMessage(e))
    } finally {
      setSaveBusy(false)
    }
  }

  const onUploadFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setUploadBusy(true)
    setRunError(null)
    try {
      const csv = await file.text()
      const res = await uploadQaTestCasesCsv(csv)
      setCatalog(res.catalog)
    } catch (err) {
      setRunError(getApiErrorMessage(err))
    } finally {
      setUploadBusy(false)
    }
  }

  const onDownloadTemplate = async () => {
    try {
      const res = await fetchQaCsvTemplate()
      downloadText('ott-cms-test-case-template.csv', res.csv ?? catalog?.csvTemplate ?? '', 'text/csv')
    } catch {
      if (catalog?.csvTemplate) downloadText('ott-cms-test-case-template.csv', catalog.csvTemplate, 'text/csv')
    }
  }

  const onDelete = async (tc) => {
    if (!window.confirm(`Delete test case ${tc.id}?`)) return
    setRunError(null)
    try {
      const updated = await deleteQaTestCase(tc.id)
      setCatalog(updated)
      setSelected((prev) => {
        const next = new Set(prev)
        next.delete(tc.id)
        return next
      })
    } catch (e) {
      setRunError(getApiErrorMessage(e))
    }
  }

  const selectedAutomated = [...selected].filter((id) => {
    const tc = testCases.find((t) => t.id === id)
    return tc?.automationStatus === 'automated'
  })

  return (
    <FeaturePageShell
      eyebrow="Operations"
      title="Test management"
      subtitle="Author, import, and execute test cases against the application."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={() => void onDownloadTemplate()}>
            CSV template
          </button>
          <button type="button" className="secondary-btn" disabled={uploadBusy} onClick={() => uploadRef.current?.click()}>
            {uploadBusy ? 'Uploading…' : 'Upload CSV'}
          </button>
          <input ref={uploadRef} type="file" accept=".csv,text/csv" hidden onChange={(e) => void onUploadFile(e)} />
          <button type="button" className="secondary-btn" onClick={openNew}>
            New test case
          </button>
          <button
            type="button"
            className="secondary-btn"
            disabled={runBusy || selectedAutomated.length === 0}
            onClick={() => void onRun({ suite: 'all', testIds: selectedAutomated })}
          >
            Run selected ({selectedAutomated.length})
          </button>
          <button type="button" className="primary-btn" disabled={runBusy} onClick={() => void onRun({ suite: 'smoke' })}>
            {runBusy ? 'Running…' : 'Run smoke (~1 min)'}
          </button>
          <button type="button" className="secondary-btn" disabled={runBusy} onClick={() => void onRun({ suite: 'all' })}>
            Run all (~15–40 min)
          </button>
        </div>
      }
    >
      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      {runNotice ? (
        <div
          className="dashboard-card"
          style={{ marginBottom: '1rem', borderColor: 'rgba(34, 197, 94, 0.35)' }}
        >
          <p className="page-subtitle" style={{ color: '#bbf7d0', margin: 0 }}>
            {runNotice}
          </p>
        </div>
      ) : null}

      {runError ? (
        <div
          className="dashboard-card"
          role="alert"
          style={{
            marginBottom: '1rem',
            borderColor: run?.stats?.passed > 0 ? 'rgba(250, 204, 21, 0.35)' : 'rgba(248, 113, 113, 0.35)',
          }}
        >
          <p className="page-subtitle" style={{ color: run?.stats?.passed > 0 ? '#fde68a' : '#fecaca', margin: 0 }}>
            {runError}
          </p>
        </div>
      ) : null}

      {runBusy ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Playwright is running in the background. Smoke ~1 min; full suite ~15–40 min. Keep UI (
            <strong>5173</strong>) and API (<strong>4000</strong>) up until the button returns to normal.
          </p>
        </div>
      ) : null}

      {run?.results?.length && !runBusy ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <div className="section-header" style={{ marginBottom: '0.75rem' }}>
            <h2 style={{ margin: 0, fontSize: '1rem' }}>Last run — per test ID</h2>
            <button type="button" className="text-action" onClick={() => setLastRunFilter((v) => !v)}>
              {lastRunFilter ? 'Show all test cases' : 'Show only these in table'}
            </button>
          </div>
          <div className="table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th scope="col">Test ID</th>
                  <th scope="col">Result</th>
                  <th scope="col">Detail</th>
                </tr>
              </thead>
              <tbody>
                {run.results.map((r) => (
                  <tr key={r.id ?? r.title}>
                    <td>
                      <span className="mono-badge">{r.id ?? '—'}</span>
                    </td>
                    <td>
                      <span className={statusChip(r.status)}>{r.status}</span>
                    </td>
                    <td style={{ maxWidth: '420px' }}>{r.error?.trim() || (r.status === 'passed' ? 'OK' : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="page-subtitle" style={{ margin: '0.75rem 0 0' }}>
            Only rows whose <code className="mono-badge">Test ID</code> matches a Playwright test title (e.g.{' '}
            <code className="mono-badge">TC-DEMO-001:</code> …) update to <strong>passed</strong> / <strong>failed</strong>.
            <strong> Run smoke</strong> runs <code className="mono-badge">TC-DEMO-001…003</code>, not ad/monetization cases.
            Use <strong>Run selected</strong> or per-row <strong>Run</strong> for other automated IDs.
          </p>
        </div>
      ) : run?.ranAt && !runBusy ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Last run: {new Date(run.ranAt).toLocaleString()} — no TC-* ids in report (
            {run.message ?? 'see logs'}).
          </p>
        </div>
      ) : null}

      <section className="kpi-grid" style={{ marginBottom: '1rem' }}>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Test cases</p>
          <h3 className="card-value">{loading ? '…' : stats.catalogTotal}</h3>
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Last run passed</p>
          <h3 className="card-value">{loading ? '…' : stats.passed}</h3>
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Last run failed</p>
          <h3 className="card-value">{loading ? '…' : stats.failed}</h3>
        </div>
      </section>

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Test cases{lastRunFilter ? ` (${visibleCases.length} from last run)` : ''}</h2>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {lastRunById.size > 0 ? (
              <button type="button" className="secondary-btn" onClick={() => setLastRunFilter((v) => !v)}>
                {lastRunFilter ? 'Show all' : 'Last run only'}
              </button>
            ) : null}
            <button type="button" className="secondary-btn" disabled={loading} onClick={() => void load(undefined)}>
              Refresh
            </button>
          </div>
        </div>

        <div className="table-wrap" style={{ overflowX: 'auto' }}>
          <table className="dashboard-table">
            <thead>
              <tr>
                <th scope="col" style={{ width: '36px' }}>
                  <span className="sr-only">Select</span>
                </th>
                <th scope="col">Test ID</th>
                <th scope="col">Test name</th>
                <th scope="col">Test description</th>
                <th scope="col">Pre conditions</th>
                <th scope="col">Steps</th>
                <th scope="col">Expected result</th>
                <th scope="col">Actual result</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10}>Loading…</td>
                </tr>
              ) : visibleCases.length === 0 ? (
                <tr>
                  <td colSpan={10}>
                    {lastRunFilter ? 'No rows in catalog for the last run IDs. Clear “Last run only”.' : 'No test cases. Create one or upload a CSV.'}
                  </td>
                </tr>
              ) : (
                visibleCases.map((tc) => {
                  const st = displayStatus(tc, lastRunById)
                  const actual = displayActual(tc, lastRunById)
                  const inLastRun = lastRunById.has(tc.id)
                  const canRun = tc.automationStatus === 'automated'
                  const isManual = tc.source === 'manual' || tc.source === 'upload'
                  return (
                    <tr
                      key={tc.id}
                      style={inLastRun ? { background: 'rgba(34, 197, 94, 0.06)' } : undefined}
                    >
                      <td>
                        <input
                          type="checkbox"
                          checked={selected.has(tc.id)}
                          onChange={() => toggleSelect(tc.id)}
                          aria-label={`Select ${tc.id}`}
                        />
                      </td>
                      <td>
                        <span className="mono-badge">{tc.id}</span>
                      </td>
                      <td>{tc.name ?? tc.feature}</td>
                      <td style={{ maxWidth: '160px' }}>{tc.description || '—'}</td>
                      <td style={{ maxWidth: '140px' }}>{tc.preconditions || '—'}</td>
                      <td>{tc.steps?.length ?? 0}</td>
                      <td style={{ maxWidth: '180px' }}>{tc.expectedResult || '—'}</td>
                      <td style={{ maxWidth: '140px' }}>{actual || '—'}</td>
                      <td>
                        <span className={statusChip(st)}>{st}</span>
                      </td>
                      <td>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.35rem' }}>
                          <button type="button" className="text-action" onClick={() => openEdit(tc)}>
                            Edit
                          </button>
                          {canRun ? (
                            <button type="button" className="text-action" disabled={runBusy} onClick={() => void onRunOne(tc)}>
                              Run
                            </button>
                          ) : null}
                          {isManual ? (
                            <button type="button" className="text-action" onClick={() => void onDelete(tc)}>
                              Delete
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <QaTestCaseEditor
        open={editorOpen}
        initial={editorCase}
        isNew={editorNew}
        saving={saveBusy}
        onClose={() => setEditorOpen(false)}
        onSave={onSaveEditor}
      />
    </FeaturePageShell>
  )
}
