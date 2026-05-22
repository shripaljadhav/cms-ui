import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiPatch, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function GROCaseManagementPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/compliance/india/gro/cases')
  const [form, setForm] = useState({ complainant: '', email: '', description: '', contentId: '' })
  const [busy, setBusy] = useState(false)
  const [formErr, setFormErr] = useState(null)
  const [actionErr, setActionErr] = useState(null)

  const q = () => buildTenantQuery()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFormErr(null)
    try {
      await apiPost(`/api/compliance/india/gro/cases?${q()}`, {
        complainant: form.complainant.trim(),
        email: form.email.trim(),
        description: form.description.trim(),
        contentId: form.contentId.trim() || undefined,
      })
      setForm({ complainant: '', email: '', description: '', contentId: '' })
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const patch = async (id, action, extra = {}) => {
    setActionErr(null)
    try {
      await apiPatch(`/api/compliance/india/gro/cases/${id}?${q()}`, { action, ...extra })
      retry()
    } catch (err) {
      setActionErr(getApiErrorMessage(err))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Compliance · India"
      title="GRO case management"
      subtitle="Three-tier grievance tracking with acknowledgement and resolution SLAs (24h / 15 days)."
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {actionErr ? <FetchErrorBanner message={actionErr} onRetry={() => setActionErr(null)} /> : null}

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Register case</h2>
        <form className="form-grid" onSubmit={submit}>
          <div>
            <FieldLabel hint={H.compliance.groComplainant}>Complainant</FieldLabel>
            <input value={form.complainant} onChange={(e) => setForm({ ...form, complainant: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.compliance.groEmail}>Email</FieldLabel>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel hint={H.compliance.groDescription}>Description</FieldLabel>
            <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} required />
          </div>
          <div>
            <CatalogTitlePicker
              optional
              value={form.contentId}
              onChange={(id) => setForm({ ...form, contentId: id })}
              hint={H.compliance.groContentId}
              label="Related title (optional)"
            />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Saving…' : 'Create case'}
            </button>
          </div>
        </form>
        {formErr ? <p className="error-text">{formErr}</p> : null}
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Cases</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Complainant</th>
                <th>Status</th>
                <th>Level</th>
                <th>Created</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No cases.</td>
                </tr>
              ) : (
                rows.map((c) => (
                  <tr key={c.id}>
                    <td>{c.complainant}</td>
                    <td>
                      <span className="status-chip">{c.status}</span>
                    </td>
                    <td>{c.level}</td>
                    <td>{new Date(c.createdAt).toLocaleString()}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {c.status === 'submitted' ? (
                          <button type="button" className="secondary-btn" onClick={() => patch(c.id, 'acknowledge')}>
                            Acknowledge
                          </button>
                        ) : null}
                        {c.status === 'acknowledged' ? (
                          <button type="button" className="secondary-btn" onClick={() => patch(c.id, 'resolve', { note: 'Resolved via CMS' })}>
                            Resolve
                          </button>
                        ) : null}
                        {c.status !== 'closed' && c.status !== 'resolved' ? (
                          <button
                            type="button"
                            className="secondary-btn"
                            onClick={() => patch(c.id, 'escalate', { escalationLevel: 'L2', escalationRef: 'SRB-REF-DEMO' })}
                          >
                            Escalate L2
                          </button>
                        ) : null}
                        {c.status !== 'closed' ? (
                          <button type="button" className="secondary-btn" onClick={() => patch(c.id, 'close')}>
                            Close
                          </button>
                        ) : null}
                      </div>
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
