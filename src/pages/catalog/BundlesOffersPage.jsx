import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useFeaturesCatalogKey } from '../../hooks/useFeaturesCatalogKey'

export default function BundlesOffersPage() {
  const navigate = useNavigate()
  const { rows, loading, error, retry } = useFeaturesCatalogKey('bundlesOffers')

  return (
    <FeaturePageShell
      eyebrow="Catalog · commerce"
      title="Bundles & offers"
      subtitle="Plan bundles, promotional pricing, and cross-merchandised packages (SVOD + add-ons + partner packs)."
      actions={
        <button type="button" className="primary-btn" onClick={() => navigate('/collections')}>
          Open collections
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Configured bundles</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Bundles follow the same rails you configure under <strong>Collections</strong>.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Items</th>
                <th>Discount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No bundles yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.name}>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{row.items}</td>
                    <td>{row.discount}</td>
                    <td>
                      <span className={`status-chip ${row.status === 'Live' ? 'active' : 'draft'}`}>{row.status}</span>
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
