import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'

export default function PartnersListPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/platform/partners')

  return (
    <FeaturePageShell
      eyebrow="Partner & syndication"
      title="Partners"
      subtitle="Syndication partners, feeds, agreements, and revenue share."
      actions={null}
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Region</th>
                <th>Status</th>
                <th>Last agreement</th>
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
                  <td colSpan={5}>No partners.</td>
                </tr>
              ) : (
                rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.region}</td>
                    <td>{p.status}</td>
                    <td>{p.agreements?.[0]?.endDate ? new Date(p.agreements[0].endDate).toLocaleDateString() : '—'}</td>
                    <td>
                      <Link className="secondary-btn" to={`/platform/partners/${p.id}`}>
                        Open
                      </Link>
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
