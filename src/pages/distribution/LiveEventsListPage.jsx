import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function LiveEventsListPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/distribution/live-events')
  const [form, setForm] = useState({ title: '', scheduledStart: '' })
  const [busy, setBusy] = useState(false)
  const [formErr, setFormErr] = useState(null)
  const q = () => buildTenantQuery()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFormErr(null)
    try {
      const iso = new Date(form.scheduledStart).toISOString()
      await apiPost(`/api/distribution/live-events?${q()}`, {
        title: form.title.trim(),
        scheduledStart: iso,
      })
      setForm({ title: '', scheduledStart: '' })
      retry()
    } catch (ex) {
      setFormErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Live event operations"
      title="Live events"
      subtitle="One-off live events from planning through replay—not the same as 24/7 channels."
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Create event</h2>
        <form className="form-grid" onSubmit={submit}>
          <div>
            <FieldLabel hint={H.liveEvents.title}>Title</FieldLabel>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.liveEvents.scheduledStart}>Scheduled start (local)</FieldLabel>
            <input type="datetime-local" value={form.scheduledStart} onChange={(e) => setForm({ ...form, scheduledStart: e.target.value })} required />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              Create
            </button>
          </div>
        </form>
        {formErr ? <p className="error-text">{formErr}</p> : null}
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Roster</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Start</th>
                <th>State</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No events.</td>
                </tr>
              ) : (
                rows.map((ev) => (
                  <tr key={ev.id}>
                    <td>{ev.title}</td>
                    <td>{new Date(ev.scheduledStart).toLocaleString()}</td>
                    <td>
                      <span className={`status-chip ${ev.status === 'live' ? 'active' : ''}`}>{ev.status}</span>
                    </td>
                    <td>
                      <Link className="secondary-btn" to={`/distribution/live-events/${ev.id}`}>
                        Open
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </FeaturePageShell>
  )
}
