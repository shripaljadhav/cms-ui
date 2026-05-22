import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'

export default function AccessibilityHubPage() {
  const cov = useTenantApiObject('/api/accessibility/coverage')
  const policies = useTenantApiList('/api/accessibility/policies')
  const captions = useTenantApiList('/api/accessibility/captions')

  return (
    <FeaturePageShell
      eyebrow="Accessibility · MIB 2026"
      title="Accessibility hub"
      subtitle="Caption coverage, policy tiers (CC / AD / ISL), and track-level QA signals."
    >
      <FetchErrorBanner message={cov.error} onRetry={cov.retry} />

      <div className="dashboard-grid" style={{ marginBottom: 24 }}>
        <div className="dashboard-card">
          <p className="section-eyebrow">Published titles</p>
          <p className="metric-value">{cov.loading ? '…' : cov.data?.totalPublished ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">With captions (distinct)</p>
          <p className="metric-value">{cov.loading ? '…' : cov.data?.withCaptions ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">CC coverage %</p>
          <p className="metric-value">{cov.loading ? '…' : cov.data?.ccCoveragePercent ?? '—'}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Policy deadline</p>
          <p className="metric-value" style={{ fontSize: 18 }}>
            {cov.loading ? '…' : cov.data?.policyDeadline ?? '—'}
          </p>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Organization policies</h2>
        <FetchErrorBanner message={policies.error} onRetry={policies.retry} />
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Required tier</th>
                <th>Scope</th>
                <th>Block publish</th>
              </tr>
            </thead>
            <tbody>
              {policies.loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : policies.rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No policies yet.</td>
                </tr>
              ) : (
                policies.rows.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.requiredTier}</td>
                    <td>{p.contentScope}</td>
                    <td>{p.blockPublish ? 'Yes' : 'No'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Caption tracks</h2>
        <FetchErrorBanner message={captions.error} onRetry={captions.retry} />
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Content</th>
                <th>Locale</th>
                <th>Format</th>
                <th>QA</th>
                <th>Sync score</th>
              </tr>
            </thead>
            <tbody>
              {captions.loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : captions.rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No caption tracks.</td>
                </tr>
              ) : (
                captions.rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.content?.title ?? r.contentId}</td>
                    <td>{r.locale}</td>
                    <td>{r.format}</td>
                    <td>{r.qaStatus}</td>
                    <td>{r.syncScore != null ? r.syncScore : '—'}</td>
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
