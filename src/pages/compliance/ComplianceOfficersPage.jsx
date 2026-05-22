import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

const ROLES = [
  { id: 'chief_compliance', label: 'Chief Compliance Officer' },
  { id: 'nodal_contact', label: 'Nodal contact (law enforcement)' },
  { id: 'gro', label: 'Resident Grievance Officer' },
]

export default function ComplianceOfficersPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/compliance/india/officers')
  const [form, setForm] = useState({ role: 'gro', name: '', email: '', phone: '', indiaResident: true })
  const [busy, setBusy] = useState(false)
  const [formErr, setFormErr] = useState(null)
  const q = () => buildTenantQuery()

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setFormErr(null)
    try {
      await apiPost(`/api/compliance/india/officers?${q()}`, {
        role: form.role,
        name: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || undefined,
        indiaResident: form.indiaResident,
      })
      setForm({ role: 'gro', name: '', email: '', phone: '', indiaResident: true })
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Remove this officer record?')) return
    try {
      await apiDelete(`/api/compliance/india/officers/${id}?${q()}`)
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    }
  }

  const rosterComplete = ROLES.every((r) => rows.some((o) => o.role === r.id))

  return (
    <FeaturePageShell
      eyebrow="Compliance · India"
      title="Compliance officer roster"
      subtitle="Chief Compliance Officer, Nodal contact, and Resident GRO — India residency required for GRO."
      actions={
        <span className={`status-chip ${rosterComplete ? 'active' : 'review'}`}>
          {loading ? '…' : rosterComplete ? 'Roster complete' : 'Missing roles'}
        </span>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Upsert officer</h2>
        <form className="form-grid" onSubmit={submit}>
          <div>
            <FieldLabel hint={H.compliance.officerRole}>Role</FieldLabel>
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
              {ROLES.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel hint={H.compliance.officerName}>Name</FieldLabel>
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.compliance.officerEmail}>Email</FieldLabel>
            <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.compliance.officerPhone}>Phone</FieldLabel>
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8 }} title={H.compliance.indiaResident}>
            <input type="checkbox" checked={form.indiaResident} onChange={(e) => setForm({ ...form, indiaResident: e.target.checked })} />
            India resident
          </label>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              {busy ? 'Saving…' : 'Save'}
            </button>
          </div>
        </form>
        {formErr ? <p className="error-text">{formErr}</p> : null}
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Current roster</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Role</th>
                <th>Name</th>
                <th>Email</th>
                <th>India</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No officers configured.</td>
                </tr>
              ) : (
                rows.map((o) => (
                  <tr key={o.id}>
                    <td>{o.role}</td>
                    <td>{o.name}</td>
                    <td>{o.email}</td>
                    <td>{o.indiaResident ? 'Yes' : 'No'}</td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => remove(o.id)}>
                        Remove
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
