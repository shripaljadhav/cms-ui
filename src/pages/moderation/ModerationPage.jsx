import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { H } from '../../lib/fieldHints'
import { apiGet, apiPatch, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import { PRODUCT_UI } from '../../config/productUi'

function moderationStatusChipClass(status) {
  const s = String(status).toLowerCase()
  if (s === 'approved') return 'status-chip active'
  if (s === 'rejected') return 'status-chip failed'
  if (s === 'review' || s === 'changes requested') return 'status-chip review'
  return `status-chip ${s.replace(/\s+/g, '-')}`
}

export default function ModerationPage() {
  const queueRef = useRef(null)
  const [queue, setQueue] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [selectedInternalId, setSelectedInternalId] = useState(null)
  const [actionBusy, setActionBusy] = useState(false)
  const [actionError, setActionError] = useState(null)

  const [newCaseOpen, setNewCaseOpen] = useState(false)
  const [ncTitle, setNcTitle] = useState('')
  const [ncReason, setNcReason] = useState('')
  const [ncSeverity, setNcSeverity] = useState('Medium')
  const [ncSource, setNcSource] = useState('Catalog QA')
  const [ncContentId, setNcContentId] = useState('')
  const [ncSaving, setNcSaving] = useState(false)
  const [ncError, setNcError] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const data = await apiGet('/api/moderation/queue', { signal })
      if (signal?.aborted) return
      setQueue(Array.isArray(data) ? data : [])
      setSelectedInternalId((prev) => {
        if (!prev) return null
        const still = Array.isArray(data) && data.some((r) => r.internalId === prev)
        return still ? prev : null
      })
    } catch (e) {
      if (e?.name === 'AbortError') return
      setQueue([])
      setError(getApiErrorMessage(e))
      setSelectedInternalId(null)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const kpis = useMemo(() => {
    const pending = queue.filter((q) => String(q.status).toLowerCase() === 'pending').length
    const escalated = queue.filter((q) => String(q.status).toLowerCase() === 'escalated').length
    return { pending, escalated, total: queue.length }
  }, [queue])

  const pendingCases = useMemo(
    () => queue.filter((q) => String(q.status).toLowerCase() === 'pending'),
    [queue],
  )

  const slaLabel = useMemo(() => {
    if (loading) return '—'
    const p = kpis.pending
    if (p === 0) return 'Clear'
    if (p <= 5) return 'Normal'
    return 'At risk'
  }, [loading, kpis.pending])

  const exportQueueJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(queue, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `moderation-queue-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [queue])

  const scrollToQueue = useCallback(() => {
    queueRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [])

  const patchCaseStatus = useCallback(
    async (internalId, status) => {
      const qs = buildTenantQuery()
      await apiPatch(`/api/moderation/cases/${encodeURIComponent(internalId)}?${qs}`, { status })
    },
    [],
  )

  const onSingleAction = useCallback(
    async (status) => {
      if (!selectedInternalId) return
      setActionError(null)
      setActionBusy(true)
      try {
        await patchCaseStatus(selectedInternalId, status)
        await load(undefined)
      } catch (e) {
        setActionError(getApiErrorMessage(e))
      } finally {
        setActionBusy(false)
      }
    },
    [selectedInternalId, patchCaseStatus, load],
  )

  const onBulkPending = useCallback(
    async (status) => {
      if (pendingCases.length === 0) return
      if (!window.confirm(`Apply “${status}” to ${pendingCases.length} pending case(s)?`)) return
      setActionError(null)
      setActionBusy(true)
      try {
        await Promise.all(pendingCases.map((c) => patchCaseStatus(c.internalId, status)))
        await load(undefined)
      } catch (e) {
        setActionError(getApiErrorMessage(e))
      } finally {
        setActionBusy(false)
      }
    },
    [pendingCases, patchCaseStatus, load],
  )

  const selectedRow = useMemo(
    () => queue.find((r) => r.internalId === selectedInternalId) ?? null,
    [queue, selectedInternalId],
  )

  const closeNewCase = useCallback(() => {
    setNewCaseOpen(false)
    setNcError(null)
    setNcTitle('')
    setNcReason('')
    setNcSeverity('Medium')
    setNcSource('Catalog QA')
    setNcContentId('')
  }, [])

  const submitNewCase = useCallback(
    async (e) => {
      e.preventDefault()
      setNcError(null)
      const title = ncTitle.trim()
      const reason = ncReason.trim()
      if (!title || !reason) {
        setNcError('Title and reason are required.')
        return
      }
      setNcSaving(true)
      try {
        const qs = buildTenantQuery()
        const body = {
          title,
          reason,
          severity: ncSeverity,
          source: ncSource.trim() || 'CMS',
          contentId: ncContentId || null,
        }
        await apiPost(`/api/moderation/cases?${qs}`, body)
        closeNewCase()
        await load(undefined)
      } catch (err) {
        setNcError(getApiErrorMessage(err))
      } finally {
        setNcSaving(false)
      }
    },
    [ncTitle, ncReason, ncSeverity, ncSource, ncContentId, closeNewCase, load],
  )

  return (
    <div className="moderation-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Trust & safety</p>
            <h2 className="page-title">Moderation</h2>
            <p className="page-subtitle">Review queue and case decisions.</p>
          </div>

          <div className="page-header-actions">
            <button type="button" className="secondary-btn" onClick={() => setNewCaseOpen(true)}>
              New case
            </button>
            <button
              type="button"
              className="secondary-btn"
              onClick={exportQueueJson}
              disabled={loading}
              title="Download a report of the current queue"
            >
              Export Queue
            </button>
            <button type="button" className="primary-btn" onClick={scrollToQueue} disabled={loading}>
              Open Review Workspace
            </button>
          </div>
        </div>
      </section>

      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      <section className="kpi-grid">
        <div className="dashboard-card kpi-card">
          <p className="card-label">Pending in queue</p>
          <h3 className="card-value">{loading ? '—' : kpis.pending}</h3>
          {PRODUCT_UI ? null : <p className="card-change">Refreshes when you open this page</p>}
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Escalated</p>
          <h3 className="card-value">{loading ? '—' : kpis.escalated}</h3>
          {PRODUCT_UI ? null : <p className="card-change">Legal or brand review required</p>}
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Cases loaded</p>
          <h3 className="card-value">{loading ? '—' : kpis.total}</h3>
          {PRODUCT_UI ? null : <p className="card-change">Total rows returned</p>}
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Queue pressure</p>
          <h3 className="card-value">{slaLabel}</h3>
          {PRODUCT_UI ? null : <p className="card-change">Based on pending case count</p>}
        </div>
      </section>

      <div className="admin-layout">
        <div className="details-main-stack">
          <section className="dashboard-card" ref={queueRef} id="moderation-review-queue">
            <div className="section-header">
              <div>
                <p className="section-eyebrow">Review queue</p>
                <h2>Flagged items</h2>
              </div>
              <div className="page-header-actions">
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={loading || actionBusy || pendingCases.length === 0}
                  onClick={() => onBulkPending('Approved')}
                >
                  Bulk approve pending
                </button>
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={loading || actionBusy || pendingCases.length === 0}
                  onClick={() => onBulkPending('Rejected')}
                >
                  Bulk reject pending
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Case ID</th>
                    <th>Content</th>
                    <th>Reason</th>
                    <th>Severity</th>
                    <th>Source</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={6}>Loading…</td>
                    </tr>
                  ) : queue.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No cases in the queue.</td>
                    </tr>
                  ) : (
                    queue.map((item) => {
                      const id = item.internalId ?? item.id
                      const selected = id === selectedInternalId
                      return (
                        <tr
                          key={id}
                          role="button"
                          tabIndex={0}
                          aria-selected={selected}
                          style={{
                            cursor: 'pointer',
                            outline: selected ? '2px solid rgba(96, 165, 250, 0.7)' : undefined,
                            background: selected ? 'rgba(30, 58, 138, 0.25)' : undefined,
                          }}
                          onClick={() => {
                            setActionError(null)
                            setSelectedInternalId(id)
                          }}
                          onKeyDown={(ev) => {
                            if (ev.key === 'Enter' || ev.key === ' ') {
                              ev.preventDefault()
                              setActionError(null)
                              setSelectedInternalId(id)
                            }
                          }}
                        >
                          <td>{item.id}</td>
                          <td>{item.title}</td>
                          <td>{item.reason}</td>
                          <td>
                            <span className={`status-chip ${String(item.severity).toLowerCase()}`}>
                              {item.severity}
                            </span>
                          </td>
                          <td>{item.source}</td>
                          <td>
                            <span className={moderationStatusChipClass(item.status)}>{item.status}</span>
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {!PRODUCT_UI ? (
            <section className="dashboard-card">
              <div className="section-header">
                <h2>Policy areas</h2>
              </div>
              <p className="page-subtitle" style={{ marginTop: 0 }}>
                Violence, regional licensing, metadata completeness, and age ratings are reviewed in the queue above.
              </p>
            </section>
          ) : null}
        </div>

        <aside className="details-side-panel">
          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Review actions</h2>
            </div>

            {selectedRow ? (
              <p className="page-subtitle" style={{ marginTop: 0 }}>
                Selected <strong>{selectedRow.id}</strong> — {selectedRow.title}
              </p>
            ) : (
              <p className="page-subtitle" style={{ marginTop: 0 }}>
                Select a case in the table to apply a decision.
              </p>
            )}

            {actionError ? (
              <p role="alert" className="page-subtitle" style={{ color: '#f87171', marginTop: '0.5rem' }}>
                {actionError}
              </p>
            ) : null}

            <div className="side-actions">
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!selectedInternalId || actionBusy}
                onClick={() => onSingleAction('Approved')}
              >
                Approve selected
              </button>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!selectedInternalId || actionBusy}
                onClick={() => onSingleAction('Review')}
              >
                Request changes
              </button>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!selectedInternalId || actionBusy}
                onClick={() => onSingleAction('Escalated')}
              >
                Escalate to legal
              </button>
              <button
                type="button"
                className="primary-btn full-width"
                disabled={!selectedInternalId || actionBusy}
                onClick={() => onSingleAction('Rejected')}
              >
                Reject content
              </button>
            </div>
          </section>
        </aside>
      </div>

      {newCaseOpen ? (
        <div
          className="video-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="New moderation case"
          onClick={closeNewCase}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '30rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">New moderation case</h3>
              <button type="button" className="secondary-btn" onClick={closeNewCase}>
                Close
              </button>
            </div>
            <form onSubmit={submitNewCase} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <FieldLabel
                className="card-label"
                htmlFor="mod-case-title"
                hint={H.moderation.title}
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                Title
              </FieldLabel>
              <input
                id="mod-case-title"
                style={inputStyle}
                value={ncTitle}
                onChange={(ev) => setNcTitle(ev.target.value)}
                placeholder="e.g. Missing hero artwork"
              />
              <FieldLabel
                className="card-label"
                htmlFor="mod-case-reason"
                hint={H.moderation.reason}
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                Reason
              </FieldLabel>
              <textarea
                id="mod-case-reason"
                rows={3}
                style={{ ...inputStyle, minHeight: '4rem', resize: 'vertical' }}
                value={ncReason}
                onChange={(ev) => setNcReason(ev.target.value)}
                placeholder="Describe the flag or policy concern"
              />
              <FieldLabel
                className="card-label"
                htmlFor="mod-case-sev"
                hint={H.moderation.severity}
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                Severity
              </FieldLabel>
              <select
                id="mod-case-sev"
                style={selectStyle}
                value={ncSeverity}
                onChange={(ev) => setNcSeverity(ev.target.value)}
              >
                <option value="Low">Low</option>
                <option value="Medium">Medium</option>
                <option value="High">High</option>
              </select>
              <FieldLabel
                className="card-label"
                htmlFor="mod-case-src"
                hint={H.moderation.source}
                style={{ display: 'block', marginBottom: '0.35rem' }}
              >
                Source
              </FieldLabel>
              <input
                id="mod-case-src"
                style={inputStyle}
                value={ncSource}
                onChange={(ev) => setNcSource(ev.target.value)}
                placeholder="e.g. Compliance, UGC upload"
              />
              <div style={{ marginBottom: '0.75rem' }}>
                <CatalogTitlePicker
                  id="mod-case-content"
                  optional
                  value={ncContentId}
                  onChange={setNcContentId}
                  hint={H.moderation.contentId}
                  label="Related title (optional)"
                />
              </div>
              {ncError ? (
                <p role="alert" style={{ color: '#f87171', marginBottom: '0.75rem' }}>
                  {ncError}
                </p>
              ) : null}
              <div className="page-header-actions" style={{ marginTop: '0.5rem' }}>
                <button type="button" className="secondary-btn" onClick={closeNewCase} disabled={ncSaving}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={ncSaving}>
                  {ncSaving ? 'Creating…' : 'Create case'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  )
}

const inputStyle = {
  width: '100%',
  padding: '0.5rem 0.65rem',
  marginBottom: '0.75rem',
  background: 'rgba(15, 23, 42, 0.6)',
  border: '1px solid rgba(148, 163, 184, 0.35)',
  borderRadius: '6px',
  color: '#e2e8f0',
}

const selectStyle = {
  width: '100%',
  padding: '0.5rem 0.65rem',
  marginBottom: '0.75rem',
  background: 'rgba(15, 23, 42, 0.9)',
  border: '1px solid rgba(148, 163, 184, 0.35)',
  borderRadius: '6px',
  color: '#e2e8f0',
}
