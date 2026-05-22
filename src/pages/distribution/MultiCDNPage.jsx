import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { formatRoutingConditionsPreview } from '../../lib/operatorFormat'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function MultiCDNPage() {
  const providers = useTenantApiList('/api/distribution/cdn/providers')
  const rules = useTenantApiList('/api/distribution/cdn/routing-rules')

  const [pForm, setPForm] = useState({ name: '', regions: 'ap-south-1', protocols: 'HLS,DASH', costPerGB: '0.08' })
  const [rForm, setRForm] = useState({ providerId: '', priority: '10', conditions: '{"geo":"IN"}' })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const q = () => buildTenantQuery()

  const createProvider = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await apiPost(`/api/distribution/cdn/providers?${q()}`, {
        name: pForm.name.trim(),
        regions: pForm.regions.split(',').map((s) => s.trim()).filter(Boolean),
        protocols: pForm.protocols.split(',').map((s) => s.trim()).filter(Boolean),
        costPerGB: Number(pForm.costPerGB) || 0,
        status: 'active',
      })
      providers.retry()
      setPForm({ name: '', regions: 'ap-south-1', protocols: 'HLS,DASH', costPerGB: '0.08' })
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const createRule = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      let conditions
      try {
        conditions = JSON.parse(rForm.conditions)
      } catch {
        throw new Error('Conditions must be valid structured data.')
      }
      await apiPost(`/api/distribution/cdn/routing-rules?${q()}`, {
        providerId: rForm.providerId.trim(),
        priority: Number(rForm.priority) || 0,
        conditions,
        enabled: true,
      })
      rules.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const deleteRule = async (id) => {
    if (!window.confirm('Delete routing rule?')) return
    try {
      await apiDelete(`/api/distribution/cdn/routing-rules/${id}?${q()}`)
      rules.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Distribution"
      title="Multi-CDN configuration"
      subtitle="Delivery providers, routing, and failover rules."
      actions={
        <Link className="secondary-btn" to="/distribution/cdn/health">
          Delivery health
        </Link>
      }
    >
      {err ? <FetchErrorBanner message={err} onRetry={() => setErr(null)} /> : null}

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Add CDN provider</h2>
        <form className="form-grid" onSubmit={createProvider}>
          <div>
            <FieldLabel hint={H.multiCdn.name}>Name</FieldLabel>
            <input value={pForm.name} onChange={(e) => setPForm({ ...pForm, name: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.multiCdn.regions}>Regions (comma)</FieldLabel>
            <input value={pForm.regions} onChange={(e) => setPForm({ ...pForm, regions: e.target.value })} />
          </div>
          <div>
            <FieldLabel hint={H.multiCdn.protocols}>Protocols (comma)</FieldLabel>
            <input value={pForm.protocols} onChange={(e) => setPForm({ ...pForm, protocols: e.target.value })} />
          </div>
          <div>
            <FieldLabel hint={H.multiCdn.costPerGb}>Cost / GB</FieldLabel>
            <input value={pForm.costPerGB} onChange={(e) => setPForm({ ...pForm, costPerGB: e.target.value })} />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              Add provider
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Providers</h2>
        <FetchErrorBanner message={providers.error} onRetry={providers.retry} />
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Regions</th>
                <th>Protocols</th>
                <th>Cost/GB</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {providers.loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : providers.rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No providers.</td>
                </tr>
              ) : (
                providers.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{(p.regions || []).join(', ')}</td>
                    <td>{(p.protocols || []).join(', ')}</td>
                    <td>{p.costPerGB}</td>
                    <td>{p.status}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Add routing rule</h2>
        <form className="form-grid" onSubmit={createRule}>
          <div>
            <FieldLabel hint={H.multiCdn.providerId}>Provider</FieldLabel>
            <input
              value={rForm.providerId}
              onChange={(e) => setRForm({ ...rForm, providerId: e.target.value })}
              placeholder="ID from providers table above"
              required
            />
          </div>
          <div>
            <FieldLabel hint={H.multiCdn.priority}>Priority</FieldLabel>
            <input value={rForm.priority} onChange={(e) => setRForm({ ...rForm, priority: e.target.value })} />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel hint={H.multiCdn.matchCriteria}>Match criteria (structured, e.g. geo region)</FieldLabel>
            <input value={rForm.conditions} onChange={(e) => setRForm({ ...rForm, conditions: e.target.value })} />
          </div>
          <button type="submit" className="primary-btn" disabled={busy}>
            Add rule
          </button>
        </form>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Routing rules</h2>
        <FetchErrorBanner message={rules.error} onRetry={rules.retry} />
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Priority</th>
                <th>Provider</th>
                <th>Enabled</th>
                <th>Match criteria</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rules.loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rules.rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No rules.</td>
                </tr>
              ) : (
                rules.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.priority}</td>
                    <td>{r.provider?.name ?? r.providerId}</td>
                    <td>{r.enabled ? 'Yes' : 'No'}</td>
                    <td>
                      <span className="page-subtitle" style={{ fontSize: 13 }}>
                        {formatRoutingConditionsPreview(r.conditions)}
                      </span>
                    </td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => deleteRule(r.id)}>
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

      <p className="page-subtitle" style={{ marginTop: 24 }}>
        Open <Link to="/distribution/cdn/health">Delivery health</Link> for live samples, cost estimate, and the failover
        audit log. To see which CDN a title would use, open it from the catalog and go to <strong>Playback preview</strong>.
      </p>
    </FeaturePageShell>
  )
}
