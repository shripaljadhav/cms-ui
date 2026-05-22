import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import { PRODUCT_UI } from '../../config/productUi'
import {
  createRightsWindow,
  deleteRightsWindow,
  importRightsWindowsCsv,
  listRightsWindows,
  updateRightsWindow,
} from '../../lib/rightsApi'
import {
  RIGHTS_REGION_OPTIONS,
  RIGHTS_STATUS_OPTIONS,
  RIGHTS_TIER_OPTIONS,
  RIGHTS_TITLE_SCOPE_OPTIONS,
  normalizeRightsRegion,
  regionForApi,
  titleScopeFromContentId,
} from '../../lib/rightsWindowOptions'

function regionSelectOptions(currentValue) {
  const norm = normalizeRightsRegion(currentValue)
  const base = RIGHTS_REGION_OPTIONS
  if (norm && !base.some((o) => o.value === norm)) {
    return [...base, { value: norm, label: `${norm} (saved value)` }]
  }
  return base
}

function formatDt(value) {
  if (value == null || value === '') return '—'
  try {
    return new Date(value).toLocaleString()
  } catch {
    return String(value)
  }
}

function toIsoFromLocal(value) {
  if (!value) return null
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return null
  return d.toISOString()
}

function isoToDatetimeLocal(iso) {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const pad = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

export default function RightsWindowsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [titleScope, setTitleScope] = useState('specific')
  const [contentId, setContentId] = useState('')
  const [region, setRegion] = useState('IN')
  const [startLocal, setStartLocal] = useState('')
  const [endLocal, setEndLocal] = useState('')
  const [tier, setTier] = useState('svod')
  const [formStatus, setFormStatus] = useState('active')
  const [formSaving, setFormSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [patchingId, setPatchingId] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [actionError, setActionError] = useState(null)

  const importFileRef = useRef(null)
  const [importBusy, setImportBusy] = useState(false)
  const [importSummary, setImportSummary] = useState(null)

  const [editRow, setEditRow] = useState(null)
  const [editTitleScope, setEditTitleScope] = useState('specific')
  const [editContentId, setEditContentId] = useState('')
  const [editRegion, setEditRegion] = useState('IN')
  const [editStartLocal, setEditStartLocal] = useState('')
  const [editEndLocal, setEditEndLocal] = useState('')
  const [editTier, setEditTier] = useState('svod')
  const [editStatus, setEditStatus] = useState('active')
  const [editSaving, setEditSaving] = useState(false)
  const [editError, setEditError] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const data = await listRightsWindows({ signal })
      if (signal?.aborted) return
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      if (e?.name === 'AbortError') return
      setRows([])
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

  useEffect(() => {
    if (!editRow) return
    setEditContentId(editRow.contentId ?? '')
    setEditTitleScope(titleScopeFromContentId(editRow.contentId))
    setEditRegion(normalizeRightsRegion(editRow.region))
    setEditStartLocal(isoToDatetimeLocal(editRow.startDate))
    setEditEndLocal(editRow.endDate ? isoToDatetimeLocal(editRow.endDate) : '')
    setEditTier(String(editRow.tier ?? 'svod').toLowerCase())
    setEditStatus(String(editRow.status ?? 'active'))
    setEditError(null)
    const t = window.setTimeout(() => {
      document.getElementById('edit-rights-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 0)
    return () => clearTimeout(t)
  }, [editRow])

  const submitAdd = async (e) => {
    e.preventDefault()
    const r = region.trim()
    if (!r) {
      setFormError('Region is required.')
      return
    }
    const startIso = toIsoFromLocal(startLocal)
    if (!startIso) {
      setFormError('Start date and time are required.')
      return
    }
    setFormSaving(true)
    setFormError(null)
    try {
      const body = {
        region: regionForApi(r),
        startDate: startIso,
        tier,
        status: formStatus,
      }
      const endIso = toIsoFromLocal(endLocal)
      if (endIso) body.endDate = endIso
      if (titleScope === 'specific') {
        const cid = contentId.trim()
        if (!cid) {
          setFormError('Pick a title or change scope to “All titles”.')
          setFormSaving(false)
          return
        }
        body.contentId = cid
      }

      await createRightsWindow(body)
      setStartLocal('')
      setEndLocal('')
      await load(undefined)
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setFormSaving(false)
    }
  }

  const patchStatus = async (id, current, next) => {
    if (next === current) return
    setPatchingId(id)
    setActionError(null)
    try {
      await updateRightsWindow(id, { status: next })
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
      await load(undefined)
    } finally {
      setPatchingId(null)
    }
  }

  const scrollToAddForm = () => {
    document.getElementById('add-rights-window')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const rightsCsvTemplateHref = `data:text/csv;charset=utf-8,${encodeURIComponent(
    'region,startDate,endDate,contentId,tier,status\nIN,2025-06-01T12:00:00.000Z,2026-06-01T12:00:00.000Z,CNT-1001,svod,active\n',
  )}`

  const onPickImportFile = () => importFileRef.current?.click()

  const onImportFile = async (e) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setImportBusy(true)
    setImportSummary(null)
    setActionError(null)
    try {
      const text = await file.text()
      const res = await importRightsWindowsCsv(text)
      setImportSummary(res)
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setImportBusy(false)
    }
  }

  const onDeleteWindow = async (row) => {
    if (!row?.id) return
    if (!window.confirm(`Delete rights window ${row.id} for ${row.region}?`)) return
    setDeletingId(row.id)
    setActionError(null)
    try {
      await deleteRightsWindow(row.id)
      if (editRow?.id === row.id) setEditRow(null)
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  const submitEdit = async (e) => {
    e.preventDefault()
    if (!editRow) return
    const r = editRegion.trim()
    if (!r) {
      setEditError('Region is required.')
      return
    }
    const startIso = toIsoFromLocal(editStartLocal)
    if (!startIso) {
      setEditError('Start date and time are required.')
      return
    }
    if (editEndLocal.trim()) {
      const endIso = toIsoFromLocal(editEndLocal)
      if (!endIso) {
        setEditError('Invalid end date and time.')
        return
      }
    }

    setEditSaving(true)
    setEditError(null)
    setActionError(null)
    try {
      const body = {
        region: regionForApi(r),
        startDate: startIso,
        tier: editTier,
        status: editStatus,
      }
      if (editEndLocal.trim()) {
        body.endDate = toIsoFromLocal(editEndLocal)
      } else {
        body.endDate = null
      }
      if (editTitleScope === 'specific') {
        const cid = editContentId.trim()
        if (!cid) {
          setEditError('Pick a title or change scope to “All titles”.')
          setEditSaving(false)
          return
        }
        body.contentId = cid
      } else {
        body.contentId = null
      }

      await updateRightsWindow(editRow.id, body)
      setEditRow(null)
      await load(undefined)
    } catch (err) {
      setEditError(getApiErrorMessage(err))
    } finally {
      setEditSaving(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Catalog · licensing"
      title="Rights & windows"
      subtitle="Where each title may be offered, by region and contract dates. Add windows below or import many at once from CSV."
      actions={
        <>
          <input
            ref={importFileRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            style={{ display: 'none' }}
            onChange={(ev) => void onImportFile(ev)}
          />
          <a
            href={rightsCsvTemplateHref}
            download="rights-windows-template.csv"
            className="secondary-btn"
            style={{ textDecoration: 'none', display: 'inline-flex', alignItems: 'center' }}
          >
            CSV template
          </a>
          <button type="button" className="secondary-btn" disabled={importBusy} onClick={onPickImportFile}>
            {importBusy ? 'Importing…' : 'Import CSV'}
          </button>
          <button type="button" className="secondary-btn" onClick={() => void load()}>
            Refresh
          </button>
          <button type="button" className="primary-btn" onClick={scrollToAddForm}>
            Add window
          </button>
        </>
      }
    >
      {error ? (
        <div
          className="dashboard-card"
          role="alert"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {error}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => void load()}>
            Retry
          </button>
        </div>
      ) : null}

      {actionError ? (
        <div
          className="dashboard-card"
          role="alert"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {actionError}
          </p>
        </div>
      ) : null}

      {importSummary ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <div className="section-header">
            <h2>Import result</h2>
            <button type="button" className="secondary-btn" onClick={() => setImportSummary(null)}>
              Dismiss
            </button>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Created <strong>{importSummary.created}</strong> window(s). Skipped empty rows:{' '}
            <strong>{importSummary.skippedEmpty ?? 0}</strong>.
            {importSummary.errors?.length ? (
              <>
                {' '}
                <strong>{importSummary.errors.length}</strong> row(s) failed — see below.
              </>
            ) : null}
          </p>
          {importSummary.errors?.length ? (
            <ul className="simple-list" style={{ marginBottom: 0 }}>
              {importSummary.errors.slice(0, 25).map((err, idx) => (
                <li key={`${err.row}-${idx}`}>
                  Row {err.row}: {err.message}
                </li>
              ))}
              {importSummary.errors.length > 25 ? (
                <li>…and {importSummary.errors.length - 25} more (fix CSV and re-import those rows)</li>
              ) : null}
            </ul>
          ) : null}
        </div>
      ) : null}

      <div
        className="dashboard-card"
        style={{ marginBottom: '1.25rem', padding: '0.85rem 1rem', background: 'rgba(99, 102, 241, 0.06)' }}
      >
        <p className="page-subtitle" style={{ margin: 0 }}>
          A <strong>rights window</strong> is the legal/contract period when content may be offered in a{' '}
          <strong>region</strong>. Playback checks active windows against the viewer country and current time — alongside
          geo rules, packs, and entitlements. Use <strong>one title</strong> for a single film/series, or{' '}
          <strong>all titles</strong> for a tenant-wide rule (e.g. default India SVOD).
        </p>
      </div>

      <div className="dashboard-card" id="add-rights-window" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <h2>Add rights window</h2>
        </div>
        <form onSubmit={submitAdd} className="form-section">
          {formError ? (
            <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
              {formError}
            </p>
          ) : null}
          <div className="form-grid-2">
            <div className="form-field">
              <FieldLabel htmlFor="rw-scope" hint={H.rights.titleScope}>
                Applies to
              </FieldLabel>
              <select
                id="rw-scope"
                value={titleScope}
                onChange={(e) => {
                  const v = e.target.value
                  setTitleScope(v)
                  if (v === 'all') setContentId('')
                }}
              >
                {RIGHTS_TITLE_SCOPE_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            {titleScope === 'specific' ? (
              <div className="form-field">
                <CatalogTitlePicker
                  id="rw-content"
                  value={contentId}
                  onChange={setContentId}
                  hint={H.rights.contentId}
                  label="Catalog title"
                  required
                />
              </div>
            ) : (
              <div className="form-field">
                <p className="page-subtitle" style={{ margin: '1.75rem 0 0' }}>
                  No title selected — window applies to <strong>every</strong> title in the tenant catalog.
                </p>
              </div>
            )}
            <div className="form-field">
              <FieldLabel htmlFor="rw-region" hint={H.rights.region}>
                Region
              </FieldLabel>
              <select id="rw-region" value={region} onChange={(e) => setRegion(e.target.value)} required>
                {regionSelectOptions(region).map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="rw-start" hint={H.rights.start}>
                Start
              </FieldLabel>
              <input
                id="rw-start"
                type="datetime-local"
                value={startLocal}
                onChange={(e) => setStartLocal(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="rw-end" hint={H.rights.end}>
                End (optional)
              </FieldLabel>
              <input
                id="rw-end"
                type="datetime-local"
                value={endLocal}
                onChange={(e) => setEndLocal(e.target.value)}
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="rw-tier" hint={H.rights.tier}>
                Tier
              </FieldLabel>
              <select id="rw-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
                {RIGHTS_TIER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="rw-status" hint={H.rights.status}>
                Status
              </FieldLabel>
              <select id="rw-status" value={formStatus} onChange={(e) => setFormStatus(e.target.value)}>
                {RIGHTS_STATUS_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="primary-btn" disabled={formSaving}>
              {formSaving ? 'Saving…' : 'Create window'}
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Active rights</h2>
          <span className="status-pill neutral">{loading ? 'Loading…' : `${rows.length} window(s)`}</span>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Rights windows in your catalog</caption>
            <thead>
              <tr>
                <th scope="col">Title</th>
                <th scope="col">Title ID</th>
                <th scope="col">Window ref</th>
                <th scope="col">Region</th>
                <th scope="col">Tier</th>
                <th scope="col">Start</th>
                <th scope="col">End</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9}>Loading rights windows…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={9}>
                    No rights windows yet. They will list here once licensing data is added to your catalog.
                  </td>
                </tr>
              ) : (
                rows.map((row) => {
                  const rowStatus = String(row.status ?? 'active')
                  return (
                  <tr key={row.id}>
                    <td>{row.content?.title ?? '— (all titles / bundle)'}</td>
                    <td>
                      {row.contentId ? <span className="mono-badge">{row.contentId}</span> : <span>—</span>}
                    </td>
                    <td>
                      <span className="mono-badge">{row.id}</span>
                    </td>
                    <td>{row.region}</td>
                    <td>
                      <span className="mono-badge">{String(row.tier ?? '').toUpperCase()}</span>
                    </td>
                    <td>{formatDt(row.startDate)}</td>
                    <td>{row.endDate ? formatDt(row.endDate) : 'Open-ended'}</td>
                    <td>
                      <select
                        className="table-inline-select"
                        aria-label={`Status for window ${row.id}`}
                        value={rowStatus}
                        disabled={patchingId === row.id}
                        onChange={(e) => void patchStatus(row.id, rowStatus, e.target.value)}
                      >
                        {!RIGHTS_STATUS_OPTIONS.some((o) => o.value === rowStatus) ? (
                          <option value={rowStatus}>{rowStatus}</option>
                        ) : null}
                        {RIGHTS_STATUS_OPTIONS.map((o) => (
                          <option key={o.value} value={o.value}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                      <button type="button" className="secondary-btn" onClick={() => setEditRow(row)}>
                        Edit
                      </button>
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={deletingId === row.id}
                        onClick={() => void onDeleteWindow(row)}
                      >
                        {deletingId === row.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {editRow ? (
        <div className="dashboard-card" id="edit-rights-window" style={{ marginTop: '1.25rem' }}>
          <div className="section-header">
            <h2>Edit rights window</h2>
            <button type="button" className="secondary-btn" onClick={() => setEditRow(null)}>
              Cancel
            </button>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Window <span className="mono-badge">{editRow.id}</span>. Clear the title ID for catalog-wide windows; clear the end
            date for open-ended rights.
          </p>
          <form onSubmit={submitEdit} className="form-section">
            {editError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {editError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-scope" hint={H.rights.titleScope}>
                  Applies to
                </FieldLabel>
                <select
                  id="rw-edit-scope"
                  value={editTitleScope}
                  onChange={(e) => {
                    const v = e.target.value
                    setEditTitleScope(v)
                    if (v === 'all') setEditContentId('')
                  }}
                >
                  {RIGHTS_TITLE_SCOPE_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              {editTitleScope === 'specific' ? (
                <div className="form-field">
                  <CatalogTitlePicker
                    id="rw-edit-content"
                    value={editContentId}
                    onChange={setEditContentId}
                    hint={H.rights.contentId}
                    label="Catalog title"
                    required
                  />
                </div>
              ) : (
                <div className="form-field">
                  <p className="page-subtitle" style={{ margin: '1.75rem 0 0' }}>
                    Tenant-wide window (no single title ID).
                  </p>
                </div>
              )}
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-region" hint={H.rights.region}>
                  Region
                </FieldLabel>
                <select
                  id="rw-edit-region"
                  value={editRegion}
                  onChange={(e) => setEditRegion(e.target.value)}
                  required
                >
                  {regionSelectOptions(editRegion).map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-start" hint={H.rights.start}>
                  Start
                </FieldLabel>
                <input
                  id="rw-edit-start"
                  type="datetime-local"
                  value={editStartLocal}
                  onChange={(e) => setEditStartLocal(e.target.value)}
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-end" hint={H.rights.end}>
                  End (optional)
                </FieldLabel>
                <input
                  id="rw-edit-end"
                  type="datetime-local"
                  value={editEndLocal}
                  onChange={(e) => setEditEndLocal(e.target.value)}
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-tier" hint={H.rights.tier}>
                  Tier
                </FieldLabel>
                <select id="rw-edit-tier" value={editTier} onChange={(e) => setEditTier(e.target.value)}>
                  {RIGHTS_TIER_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="rw-edit-status" hint={H.rights.status}>
                  Status
                </FieldLabel>
                <select id="rw-edit-status" value={editStatus} onChange={(e) => setEditStatus(e.target.value)}>
                  {!RIGHTS_STATUS_OPTIONS.some((o) => o.value === editStatus) ? (
                    <option value={editStatus}>{editStatus}</option>
                  ) : null}
                  {RIGHTS_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={editSaving}>
                {editSaving ? 'Saving…' : 'Save window'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      {!PRODUCT_UI ? (
        <p className="page-subtitle" style={{ marginTop: '1.25rem' }}>
          Active windows are applied when playback is checked. After you change rights, open a title from{' '}
          <Link to="/content">Content library</Link> and use <strong>Playback</strong>, or open the title and go to{' '}
          <strong>Playback preview</strong>, to confirm allow or deny for a country and time.
        </p>
      ) : null}
    </FeaturePageShell>
  )
}
