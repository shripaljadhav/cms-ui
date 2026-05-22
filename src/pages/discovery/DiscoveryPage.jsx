import { Link } from 'react-router-dom'
import { PRODUCT_UI } from '../../config/productUi'

/** Link hub only — no illustrative KPIs or sample search data. */
export default function DiscoveryPage() {
  return (
    <div className="discovery-page">
      {PRODUCT_UI ? null : (
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Merchandising</p>
              <h2 className="page-title">Discovery</h2>
            </div>
          </div>
        </section>
      )}

      <section className="dashboard-card" style={{ maxWidth: 560 }}>
        <div className="section-header">
          <h2>Merchandising & ranking</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Use the tools below to control what viewers see. Search analytics and autocomplete KPIs require a
          connected warehouse — they are not shown here.
        </p>
        <div className="page-header-actions" style={{ marginTop: '1rem', justifyContent: 'flex-start' }}>
          <Link to="/collections" className="primary-btn" style={{ textDecoration: 'none' }}>
            App rails & collections
          </Link>
          <Link to="/personalization/rules" className="secondary-btn" style={{ textDecoration: 'none' }}>
            Recommendation rules
          </Link>
        </div>
      </section>
    </div>
  )
}
