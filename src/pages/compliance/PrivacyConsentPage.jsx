import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

function actorEmail() {
  if (typeof window === 'undefined') return 'operator@demo.local'
  return window.localStorage.getItem('ottcms.userEmail') || 'operator@demo.local'
}

export default function PrivacyConsentPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/compliance/privacy/programs')
  const [form, setForm] = useState({ topic: '', regions: '', notes: '' })
  const [dpiaId, setDpiaId] = useState(null)
  const [dpiaNote, setDpiaNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [localErr, setLocalErr] = useState(null)
  const q = () => buildTenantQuery()

  const submitProgram = async (e) => {
    e.preventDefault()
    setBusy(true)
    setLocalErr(null)
    try {
      await apiPost(`/api/compliance/privacy/programs?${q()}`, {
        topic: form.topic.trim(),
        regions: form.regions.trim(),
        notes: form.notes.trim() || undefined,
        status: 'active',
      })
      setForm({ topic: '', regions: '', notes: '' })
      retry()
    } catch (ex) {
      setLocalErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const recordDpia = async (e) => {
    e.preventDefault()
    if (!dpiaId) return
    setBusy(true)
    setLocalErr(null)
    try {
      await apiPost(`/api/compliance/privacy/programs/${dpiaId}/dpia?${q()}`, {
        recordedBy: actorEmail(),
        note: dpiaNote.trim(),
      })
      setDpiaId(null)
      setDpiaNote('')
      retry()
    } catch (ex) {
      setLocalErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this privacy program record?')) return
    try {
      await apiDelete(`/api/compliance/privacy/programs/${id}?${q()}`)
      retry()
    } catch (ex) {
      setLocalErr(getApiErrorMessage(ex))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Compliance"
      title="Privacy & consent"
      subtitle="Privacy programs, where they apply, and when assessments were last reviewed."
      actions={
        <button
          type="button"
          className="primary-btn"
          disabled={!rows.length || busy}
          onClick={() => {
            if (rows[0]) setDpiaId(rows[0].id)
          }}
        >
          Record DPIA (first program)
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {localErr ? <FetchErrorBanner message={localErr} onRetry={() => setLocalErr(null)} /> : null}

      {dpiaId ? (
        <div className="dashboard-card" style={{ marginBottom: 24 }}>
          <h2 className="section-header">Record DPIA review</h2>
          <form className="form-grid" onSubmit={recordDpia}>
            <div style={{ gridColumn: '1 / -1' }}>
              <FieldLabel hint={H.compliance.dpiaProgram}>Program</FieldLabel>
              <select value={dpiaId} onChange={(e) => setDpiaId(e.target.value)} required>
                {rows.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.topic}
                  </option>
                ))}
              </select>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <FieldLabel hint={H.compliance.dpiaNotes}>Notes</FieldLabel>
              <textarea rows={3} value={dpiaNote} onChange={(e) => setDpiaNote(e.target.value)} />
            </div>
            <button type="submit" className="primary-btn" disabled={busy}>
              Save & audit
            </button>
            <button type="button" className="secondary-btn" onClick={() => setDpiaId(null)}>
              Cancel
            </button>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Add program</h2>
        <form className="form-grid" onSubmit={submitProgram}>
          <div>
            <FieldLabel hint={H.compliance.consentTopic}>Topic</FieldLabel>
            <input value={form.topic} onChange={(e) => setForm({ ...form, topic: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.compliance.consentRegions}>Regions</FieldLabel>
            <input value={form.regions} onChange={(e) => setForm({ ...form, regions: e.target.value })} required />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel hint={H.compliance.consentNotes}>Notes</FieldLabel>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
          </div>
          <button type="submit" className="primary-btn" disabled={busy}>
            Create
          </button>
        </form>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Programs</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Topic</th>
                <th>Regions</th>
                <th>Status</th>
                <th>Last review</th>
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
                  <td colSpan={5}>No programs.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.topic}</td>
                    <td>{row.regions}</td>
                    <td>{row.status}</td>
                    <td>{row.lastReview ? new Date(row.lastReview).toLocaleDateString() : '—'}</td>
                    <td>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="secondary-btn" onClick={() => setDpiaId(row.id)}>
                          DPIA
                        </button>
                        <button type="button" className="secondary-btn" onClick={() => remove(row.id)}>
                          Delete
                        </button>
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
