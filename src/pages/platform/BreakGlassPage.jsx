import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function BreakGlassPage() {
  const [form, setForm] = useState({ requestedBy: '', reason: '', durationMinutes: 60 })
  const [result, setResult] = useState(null)
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    setResult(null)
    try {
      const q = buildTenantQuery()
      const res = await apiPost(`/api/platform/break-glass/requests?${q}`, {
        requestedBy: form.requestedBy.trim(),
        reason: form.reason.trim(),
        durationMinutes: Number(form.durationMinutes) || 60,
      })
      setResult(res)
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Platform operations"
      title="Break-glass access"
      subtitle="Request temporary elevated access when normal roles are not enough. Every use is logged."
    >
      {err ? <FetchErrorBanner message={err} onRetry={() => setErr(null)} /> : null}

      <div className="dashboard-card" style={{ maxWidth: 560 }}>
        <form className="form-grid" onSubmit={submit}>
          <div>
            <FieldLabel hint={H.breakGlass.requestedBy}>Requested by (email / id)</FieldLabel>
            <input value={form.requestedBy} onChange={(e) => setForm({ ...form, requestedBy: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.breakGlass.duration}>Duration (minutes)</FieldLabel>
            <input
              type="number"
              min={15}
              max={480}
              value={form.durationMinutes}
              onChange={(e) => setForm({ ...form, durationMinutes: e.target.value })}
            />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel hint={H.breakGlass.reason}>Reason</FieldLabel>
            <textarea rows={4} value={form.reason} onChange={(e) => setForm({ ...form, reason: e.target.value })} required />
          </div>
          <button type="submit" className="primary-btn" disabled={busy}>
            {busy ? 'Recording…' : 'Request break-glass'}
          </button>
        </form>
      </div>

      {result ? (
        <div className="dashboard-card" style={{ marginTop: 24 }}>
          <h2 className="section-header">Request status</h2>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            {result.message ?? (result.ok ? 'Your request was recorded.' : 'Something went wrong.')}
          </p>
          {result.expiresAt ? (
            <p className="page-subtitle">
              <strong>Suggested window ends:</strong> {new Date(result.expiresAt).toLocaleString()}
            </p>
          ) : null}
          {result.ok === false && result.error ? (
            <p className="page-subtitle" role="alert" style={{ color: '#f87171' }}>
              {result.error}
            </p>
          ) : null}
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
