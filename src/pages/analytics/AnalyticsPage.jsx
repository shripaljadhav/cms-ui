import { useEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function AnalyticsPage() {
  const scheduledReportsRef = useRef(null)
  const location = useLocation()

  useEffect(() => {
    if (location.hash === '#scheduled-reports' && scheduledReportsRef.current) {
      scheduledReportsRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }
  }, [location.hash])

  const kpis = useTenantApiObject('/api/analytics/kpis')
  const performance = useTenantApiList('/api/analytics/content-performance')
  const segments = useTenantApiList('/api/analytics/audience-segments')
  const reports = useTenantApiList('/api/analytics/scheduled-reports')

  const [repForm, setRepForm] = useState({
    name: '',
    frequency: 'weekly',
    channel: 'email',
    destination: '',
    format: 'csv',
    metrics: 'mau,watch_time',
  })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const q = () => buildTenantQuery()

  const createReport = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await apiPost(`/api/analytics/scheduled-reports?${q()}`, {
        name: repForm.name.trim(),
        frequency: repForm.frequency,
        channel: repForm.channel,
        destination: repForm.destination.trim(),
        format: repForm.format,
        metrics: repForm.metrics.split(',').map((s) => s.trim()).filter(Boolean),
        status: 'active',
      })
      setRepForm({ name: '', frequency: 'weekly', channel: 'email', destination: '', format: 'csv', metrics: 'mau,watch_time' })
      reports.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const removeReport = async (id) => {
    if (!window.confirm('Delete scheduled report?')) return
    try {
      await apiDelete(`/api/analytics/scheduled-reports/${id}?${q()}`)
      reports.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    }
  }

  const k = kpis.data

  return (
    <FeaturePageShell
      eyebrow="Reporting & insights"
      title="Analytics"
      subtitle="Audience and catalog performance, with exports when you need to share numbers."
    >
      {err ? <FetchErrorBanner message={err} onRetry={() => setErr(null)} /> : null}

      <div className="dashboard-grid" style={{ marginBottom: 24 }}>
        <div className="dashboard-card">
          <p className="section-eyebrow">Modeled MAU</p>
          <p className="metric-value">{kpis.loading ? '…' : k?.modeledMau?.toLocaleString?.() ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Published titles</p>
          <p className="metric-value">{kpis.loading ? '…' : k?.publishedTitles ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Pipeline active</p>
          <p className="metric-value">{kpis.loading ? '…' : k?.pipelineJobsActive ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Pipeline failed</p>
          <p className="metric-value">{kpis.loading ? '…' : k?.pipelineJobsFailed ?? '—'}</p>
        </div>
      </div>
      {k?.modeledMauNote ? <p className="page-subtitle" style={{ marginBottom: 24 }}>{k.modeledMauNote}</p> : null}

      <div className="dashboard-card dashboard-card-large" style={{ marginBottom: 24 }}>
        <div className="section-header">
          <h2>Engagement trend</h2>
          <span className="details-badge">Placeholder visual — wire to warehouse series</span>
        </div>
        <div className="chart-placeholder">
          <div className="bar-chart">
            {[42, 46, 54, 57, 60, 66, 68, 72, 75, 79, 83, 88].map((height, idx) => (
              <div className="bar-item" key={idx}>
                <div className="bar-fill" style={{ height: `${height}%` }} />
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="analytics-layout">
        <div>
          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <h2 className="section-header">Top content performance</h2>
            <FetchErrorBanner message={performance.error} onRetry={performance.retry} />
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Title</th>
                    <th>Completion / metric</th>
                    <th>Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {performance.loading ? (
                    <tr>
                      <td colSpan={3}>Loading…</td>
                    </tr>
                  ) : performance.rows.length === 0 ? (
                    <tr>
                      <td colSpan={3}>No content.</td>
                    </tr>
                  ) : (
                    performance.rows.map((item) => (
                      <tr key={item.contentId}>
                        <td>{item.title}</td>
                        <td>{item.completion}</td>
                        <td>{item.revenue}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="dashboard-card" id="scheduled-reports" ref={scheduledReportsRef}>
            <h2 className="section-header">Scheduled reports</h2>
            <FetchErrorBanner message={reports.error} onRetry={reports.retry} />
            <form className="form-grid" style={{ marginBottom: 16 }} onSubmit={createReport}>
              <div>
                <FieldLabel hint={H.analytics.reportName}>Name</FieldLabel>
                <input value={repForm.name} onChange={(e) => setRepForm({ ...repForm, name: e.target.value })} required />
              </div>
              <div>
                <FieldLabel hint={H.analytics.frequency}>Frequency</FieldLabel>
                <select value={repForm.frequency} onChange={(e) => setRepForm({ ...repForm, frequency: e.target.value })}>
                  <option value="daily">daily</option>
                  <option value="weekly">weekly</option>
                  <option value="monthly">monthly</option>
                </select>
              </div>
              <div>
                <FieldLabel hint={H.analytics.channel}>Channel</FieldLabel>
                <select value={repForm.channel} onChange={(e) => setRepForm({ ...repForm, channel: e.target.value })}>
                  <option value="email">email</option>
                  <option value="webhook">webhook</option>
                </select>
              </div>
              <div>
                <FieldLabel hint={H.analytics.destination}>Destination</FieldLabel>
                <input value={repForm.destination} onChange={(e) => setRepForm({ ...repForm, destination: e.target.value })} required />
              </div>
              <div>
                <FieldLabel hint={H.analytics.metrics}>Metrics (comma)</FieldLabel>
                <input value={repForm.metrics} onChange={(e) => setRepForm({ ...repForm, metrics: e.target.value })} />
              </div>
              <div style={{ alignSelf: 'end' }}>
                <button type="submit" className="primary-btn" disabled={busy}>
                  Schedule
                </button>
              </div>
            </form>
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Frequency</th>
                    <th>Channel</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {reports.loading ? (
                    <tr>
                      <td colSpan={4}>Loading…</td>
                    </tr>
                  ) : reports.rows.length === 0 ? (
                    <tr>
                      <td colSpan={4}>No scheduled reports.</td>
                    </tr>
                  ) : (
                    reports.rows.map((r) => (
                      <tr key={r.id}>
                        <td>{r.name}</td>
                        <td>{r.frequency}</td>
                        <td>{r.channel}</td>
                        <td>
                          <button type="button" className="secondary-btn" onClick={() => removeReport(r.id)}>
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <aside>
          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <h2 className="section-header">Audience segments</h2>
            <FetchErrorBanner message={segments.error} onRetry={segments.retry} />
            <div className="leaderboard">
              {segments.loading ? (
                <p>Loading…</p>
              ) : (
                segments.rows.map((segment) => (
                  <div key={segment.name} className="leaderboard-item">
                    <div>
                      <strong>{segment.name}</strong>
                      <p>{segment.note}</p>
                    </div>
                    <strong>{segment.sharePercent}%</strong>
                  </div>
                ))
              )}
            </div>
          </div>
        </aside>
      </div>
    </FeaturePageShell>
  )
}
