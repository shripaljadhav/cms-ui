import { useMemo, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function ReleaseCalendarPage() {
  const from = useMemo(() => new Date().toISOString().slice(0, 10), [])
  const to = useMemo(() => {
    const d = new Date()
    d.setDate(d.getDate() + 90)
    return d.toISOString().slice(0, 10)
  }, [])

  const { rows, loading, error, retry } = useTenantApiList('/api/catalog/calendar', {
    extraQuery: { from: `${from}T00:00:00.000Z`, to: `${to}T23:59:59.999Z` },
  })

  const [form, setForm] = useState({
    title: '',
    eventType: 'publish',
    scheduledAt: '',
    region: '',
    contentId: '',
  })
  const [busy, setBusy] = useState(false)
  const [formErr, setFormErr] = useState(null)
  const q = () => buildTenantQuery()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFormErr(null)
    try {
      await apiPost(`/api/catalog/calendar/events?${q()}`, {
        title: form.title.trim(),
        eventType: form.eventType,
        scheduledAt: new Date(form.scheduledAt).toISOString(),
        region: form.region.trim() || null,
        contentId: form.contentId.trim() || null,
      })
      setForm({ title: '', eventType: 'publish', scheduledAt: '', region: '', contentId: '' })
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this calendar event?')) return
    try {
      await apiDelete(`/api/catalog/calendar/events/${id}?${q()}`)
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Content lifecycle"
      title="Release calendar"
      subtitle="Scheduled publish, expiry, window transitions, and partner pushes — backend-driven timeline."
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Add event</h2>
        <form className="form-grid" onSubmit={submit}>
          <div>
            <FieldLabel hint={H.releaseCalendar.title}>Title</FieldLabel>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.releaseCalendar.type}>Type</FieldLabel>
            <select value={form.eventType} onChange={(e) => setForm({ ...form, eventType: e.target.value })}>
              <option value="publish">publish</option>
              <option value="expire">expire</option>
              <option value="window_open">window_open</option>
              <option value="window_close">window_close</option>
              <option value="epg">epg</option>
              <option value="partner_push">partner_push</option>
            </select>
          </div>
          <div>
            <FieldLabel hint={H.releaseCalendar.scheduled}>Scheduled (local)</FieldLabel>
            <input type="datetime-local" value={form.scheduledAt} onChange={(e) => setForm({ ...form, scheduledAt: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.releaseCalendar.region}>Region</FieldLabel>
            <input value={form.region} onChange={(e) => setForm({ ...form, region: e.target.value })} placeholder="IN" />
          </div>
          <div>
            <CatalogTitlePicker
              optional
              value={form.contentId}
              onChange={(id) => setForm({ ...form, contentId: id })}
              hint={H.releaseCalendar.contentId}
              label="Catalog title (optional)"
            />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Saving…' : 'Create'}
            </button>
          </div>
        </form>
        {formErr ? <p className="error-text">{formErr}</p> : null}
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Upcoming ({from} → {to})</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Title</th>
                <th>Type</th>
                <th>Region</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No events in range.</td>
                </tr>
              ) : (
                rows.map((ev) => (
                  <tr key={ev.id}>
                    <td>{new Date(ev.scheduledAt).toLocaleString()}</td>
                    <td>{ev.title}</td>
                    <td>{ev.eventType}</td>
                    <td>{ev.region ?? '—'}</td>
                    <td>{ev.status}</td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => remove(ev.id)}>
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
    </FeaturePageShell>
  )
}
