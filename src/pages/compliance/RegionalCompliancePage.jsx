import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useFeaturesCatalogKey } from '../../hooks/useFeaturesCatalogKey'

export default function RegionalCompliancePage() {
  const navigate = useNavigate()
  const { rows, loading, error, retry } = useFeaturesCatalogKey('regionalCompliance')

  return (
    <FeaturePageShell
      eyebrow="Compliance"
      title="Regional compliance"
      subtitle="Age ratings, content rules, mandatory certifications, and takedown workflows per jurisdiction."
      actions={
        <button type="button" className="secondary-btn" onClick={() => navigate('/compliance/india')}>
          Open policy library
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Jurisdictions</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Rules and certifications that apply in each market you serve.
          India-specific controls live under Compliance → India.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Region</th>
                <th>Rules</th>
                <th>Certification</th>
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
                  <td colSpan={4}>No jurisdictions yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.region}>
                    <td>{row.region}</td>
                    <td>{row.rules}</td>
                    <td>{row.certification}</td>
                    <td>
                      <span className={`status-chip ${row.status === 'Compliant' ? 'active' : 'review'}`}>{row.status}</span>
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
