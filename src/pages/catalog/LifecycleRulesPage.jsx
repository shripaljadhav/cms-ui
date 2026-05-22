import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { summarizeLifecycleSteps } from '../../lib/operatorFormat'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function LifecycleRulesPage() {
  const { data, loading, error, retry } = useTenantApiObject('/api/catalog/lifecycle-policies')
  const chains = data?.windowingChains ?? []

  const [form, setForm] = useState({
    name: '',
    contentType: 'movie',
    stepsJson: '[{"tier":"tvod","offsetDays":0,"regions":["IN"]},{"tier":"svod","offsetDays":90,"regions":["global"]}]',
  })
  const [busy, setBusy] = useState(false)
  const [formErr, setFormErr] = useState(null)
  const q = () => buildTenantQuery()

  const submit = async (e) => {
    e.preventDefault()
    let steps
    try {
      steps = JSON.parse(form.stepsJson)
    } catch {
      setFormErr('Steps must be a valid list (array of step objects).')
      return
    }
    setBusy(true)
    setFormErr(null)
    try {
      await apiPost(`/api/catalog/windowing-chains?${q()}`, {
        name: form.name.trim(),
        steps,
        contentType: form.contentType,
        status: 'active',
      })
      setForm({
        name: '',
        contentType: 'movie',
        stepsJson: '[{"tier":"tvod","offsetDays":0,"regions":["IN"]}]',
      })
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async (id) => {
    if (!window.confirm('Delete this windowing chain?')) return
    try {
      await apiDelete(`/api/catalog/windowing-chains/${id}?${q()}`)
      retry()
    } catch (err) {
      setFormErr(getApiErrorMessage(err))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Content lifecycle"
      title="Lifecycle rules & windowing"
      subtitle="How titles move between release windows—from theaters through subscription and ad-supported."
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      {data?.autoArchiveNotes ? (
        <div className="dashboard-card" style={{ marginBottom: 24 }}>
          <h2 className="section-header">Auto-archive & storage</h2>
          <p className="page-subtitle">{data.autoArchiveNotes}</p>
        </div>
      ) : null}

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">New windowing chain</h2>
        <form onSubmit={submit}>
          <div className="form-grid">
            <div>
              <FieldLabel hint={H.lifecycle.name}>Name</FieldLabel>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
            </div>
            <div>
              <FieldLabel hint={H.lifecycle.contentType}>Content type</FieldLabel>
              <input value={form.contentType} onChange={(e) => setForm({ ...form, contentType: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'block', marginTop: 12 }}>
            <FieldLabel hint={H.lifecycle.stepChain}>Step chain (structured list)</FieldLabel>
            <textarea
              style={{ width: '100%', minHeight: 120, fontFamily: 'monospace', fontSize: 13 }}
              value={form.stepsJson}
              onChange={(e) => setForm({ ...form, stepsJson: e.target.value })}
            />
          </div>
          <button type="submit" className="primary-btn" style={{ marginTop: 12 }} disabled={busy}>
            {busy ? 'Saving…' : 'Create chain'}
          </button>
        </form>
        {formErr ? <p className="error-text">{formErr}</p> : null}
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Windowing chains</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Content type</th>
                <th>Status</th>
                <th>Flow</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : chains.length === 0 ? (
                <tr>
                  <td colSpan={5}>No chains.</td>
                </tr>
              ) : (
                chains.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.contentType}</td>
                    <td>{c.status}</td>
                    <td>
                      <span className="page-subtitle" style={{ fontSize: 13, display: 'block', lineHeight: 1.45 }}>
                        {summarizeLifecycleSteps(c.steps)}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => remove(c.id)}>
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
