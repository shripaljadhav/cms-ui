import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'

export default function SystemHealthPage() {
  const { data, loading, error, retry } = useTenantApiObject('/api/platform/system-health')

  return (
    <FeaturePageShell
      eyebrow="Platform operations"
      title="System health"
      subtitle="Signals from processing, partner webhooks, and core services."
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      {loading ? (
        <p>Loading…</p>
      ) : data ? (
        <>
          <div className="dashboard-grid" style={{ marginBottom: 24 }}>
            <div className="dashboard-card">
              <p className="section-eyebrow">Core application</p>
              <p className="metric-value">{data.api?.ok ? 'Healthy' : 'Degraded'}</p>
              <p className="page-subtitle" style={{ fontSize: 12 }}>
                {data.api?.checkedAt}
              </p>
            </div>
            <div className="dashboard-card">
              <p className="section-eyebrow">Organizations</p>
              <p className="metric-value">{data.platform?.tenants ?? '—'}</p>
            </div>
            <div className="dashboard-card">
              <p className="section-eyebrow">Staff users</p>
              <p className="metric-value">{data.platform?.staffUsers ?? '—'}</p>
            </div>
            <div className="dashboard-card">
              <p className="section-eyebrow">Pipeline jobs (queued/running)</p>
              <p className="metric-value">{data.pipeline?.jobsActiveOrQueued ?? '—'}</p>
            </div>
            <div className="dashboard-card">
              <p className="section-eyebrow">Failed jobs (24h, this organization)</p>
              <p className="metric-value">{data.pipeline?.jobsFailedLast24hTenant ?? '—'}</p>
            </div>
            <div className="dashboard-card">
              <p className="section-eyebrow">Webhook failures (24h)</p>
              <p className="metric-value">{data.webhooks?.deliveriesFailedLast24h ?? '—'}</p>
            </div>
          </div>

          <div className="dashboard-card">
            <h2 className="section-header">Organization directory</h2>
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Name</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.platform?.tenantDirectory || []).map((row) => (
                    <tr key={row.key}>
                      <td>
                        <code>{row.key}</code>
                      </td>
                      <td>{row.name}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </FeaturePageShell>
  )
}
