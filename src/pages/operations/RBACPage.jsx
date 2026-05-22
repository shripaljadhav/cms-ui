import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'

export default function RBACPage() {
  const { rows: roles, loading, error, retry } = useTenantApiList('/api/iam/roles')

  return (
    <FeaturePageShell
      eyebrow="Operations"
      title="Roles (RBAC)"
      subtitle="Who can publish, bill, moderate, and change platform settings—aligned with how your organization delegates access."
      actions={null}
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Roles</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Roles and their permissions</caption>
            <thead>
              <tr>
                <th scope="col">Role</th>
                <th scope="col">Permissions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={2}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={2}>Roles could not be loaded.</td>
                </tr>
              ) : roles.length === 0 ? (
                <tr>
                  <td colSpan={2}>No roles defined yet.</td>
                </tr>
              ) : (
                roles.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>
                      <span className="page-subtitle" style={{ display: 'block', lineHeight: 1.6, fontSize: '0.9rem' }}>
                        {(row.permissions ?? []).join(' · ')}
                      </span>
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
