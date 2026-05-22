import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'

export default function AdaptersCatalogPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/platform/adapters')

  return (
    <FeaturePageShell
      eyebrow="Platform operations"
      title="Provider adapters catalog"
      subtitle="Certified connectors for DRM, ads, billing, search, and data warehouses."
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Category</th>
                <th>Name</th>
                <th>Vendor</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No adapters.</td>
                </tr>
              ) : (
                rows.map((a) => (
                  <tr key={a.id}>
                    <td>{a.category}</td>
                    <td>{a.name}</td>
                    <td>{a.vendor}</td>
                    <td>
                      <span className="status-chip">{a.status}</span>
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
