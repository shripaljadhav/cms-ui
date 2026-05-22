import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'

export default function IntegrationsHubPage() {
  const navigate = useNavigate()
  const { rows, loading, error, retry } = useTenantApiList('/api/platform/integrations')

  return (
    <FeaturePageShell
      eyebrow="Platform"
      title="Integrations hub"
      subtitle="Third-party connectors: metadata (TMS), CRM, marketing automation, support, and data warehouses."
      actions={
        <button type="button" className="secondary-btn" onClick={() => navigate('/platform/adapters')}>
          Browse marketplace
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Connections</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Integration connections</caption>
            <thead>
              <tr>
                <th scope="col">Integration</th>
                <th scope="col">Type</th>
                <th scope="col">Sync</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={4}>Integrations could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No integrations yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{row.sync}</td>
                    <td>
                      <span className={`status-chip ${row.status === 'Connected' ? 'active' : 'review'}`}>{row.status}</span>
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
