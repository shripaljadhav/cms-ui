import { useCallback, useEffect, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiGet, apiPatch, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'

export default function FeatureFlagsPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/platform/feature-flags')
  const [auditOpen, setAuditOpen] = useState(false)
  const [auditRows, setAuditRows] = useState([])
  const [auditLoading, setAuditLoading] = useState(false)
  const [auditError, setAuditError] = useState(null)
  const [patchError, setPatchError] = useState(null)
  const [patchingId, setPatchingId] = useState(null)

  const loadAudit = useCallback(async () => {
    setAuditError(null)
    setAuditLoading(true)
    try {
      const qs = buildTenantQuery()
      const data = await apiGet(`/api/platform/feature-flags/audit?${qs}`)
      setAuditRows(Array.isArray(data) ? data : [])
    } catch (e) {
      setAuditRows([])
      setAuditError(getApiErrorMessage(e))
    } finally {
      setAuditLoading(false)
    }
  }, [])

  useEffect(() => {
    if (auditOpen) loadAudit()
  }, [auditOpen, loadAudit])

  const toggleEnabled = async (id, enabled) => {
    setPatchError(null)
    setPatchingId(id)
    try {
      const qs = buildTenantQuery()
      await apiPatch(`/api/platform/feature-flags/${id}?${qs}`, { enabled: !enabled })
      retry()
      if (auditOpen) await loadAudit()
    } catch (e) {
      setPatchError(getApiErrorMessage(e))
    } finally {
      setPatchingId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Platform"
      title="Feature flags"
      subtitle="Gradual rollouts, cohort targeting, and kill switches for risky features across apps and web."
      actions={
        <button
          type="button"
          className="secondary-btn"
          onClick={() => {
            setAuditOpen((o) => !o)
          }}
        >
          {auditOpen ? 'Hide history' : 'View history'}
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {patchError ? (
        <div
          role="alert"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {patchError}
          </p>
        </div>
      ) : null}

      {auditOpen ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <div className="section-header">
            <h2>Flag change history</h2>
            <button type="button" className="secondary-btn" onClick={() => loadAudit()} disabled={auditLoading}>
              Refresh
            </button>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>Recent changes to flags.</p>
          {auditError ? <p style={{ color: '#f87171' }}>{auditError}</p> : null}
          <div className="table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Time</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Target</th>
                </tr>
              </thead>
              <tbody>
                {auditLoading ? (
                  <tr>
                    <td colSpan={4}>Loading…</td>
                  </tr>
                ) : auditRows.length === 0 ? (
                  <tr>
                    <td colSpan={4}>No audit rows yet. Toggle a flag to generate entries.</td>
                  </tr>
                ) : (
                  auditRows.map((r, i) => (
                    <tr key={`${r.time}-${r.action}-${i}`}>
                      <td>{r.time}</td>
                      <td>{r.actor}</td>
                      <td>
                        <span className="mono-badge" style={{ whiteSpace: 'normal', wordBreak: 'break-all' }}>
                          {r.action}
                        </span>
                      </td>
                      <td>{r.target}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Flags</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>Turn features on or off for your apps and websites.</p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Key</th>
                <th>Rollout</th>
                <th>Cohort</th>
                <th>Owner</th>
                <th>Enabled</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No feature flags for your organization.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="mono-badge">{row.key}</span>
                    </td>
                    <td>{row.rollout}</td>
                    <td>{row.cohort}</td>
                    <td>{row.owner}</td>
                    <td>
                      <button
                        type="button"
                        className={row.enabled ? 'primary-btn' : 'secondary-btn'}
                        style={{ padding: '0.35rem 0.75rem', fontSize: '0.85rem' }}
                        disabled={patchingId === row.id}
                        onClick={() => toggleEnabled(row.id, row.enabled)}
                      >
                        {patchingId === row.id ? '…' : row.enabled ? 'On' : 'Off'}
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
