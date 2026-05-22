import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'

export default function QoEAnalyticsPage() {
  const navigate = useNavigate()
  const { rows, loading, error, retry } = useTenantApiList('/api/insights/qoe-metrics')

  return (
    <FeaturePageShell
      eyebrow="Insights"
      title="Quality of experience (QoE)"
      subtitle="How viewers experience playback: startup time, rebuffering, quality steps, and error signals from your apps and players."
      actions={
        <button
          type="button"
          className="secondary-btn"
          onClick={() => navigate('/analytics')}
          title="Open Analytics for scheduled reports and exports"
        >
          Open analytics
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <section className="kpi-grid">
        {loading ? (
          <div className="dashboard-card kpi-card">
            <p className="card-label">Loading…</p>
            <h3 className="card-value">—</h3>
            <p className="card-change">Fetching QoE metrics</p>
          </div>
        ) : error ? null : rows.length === 0 ? (
          <div className="dashboard-card kpi-card">
            <p className="card-label">No data</p>
            <h3 className="card-value">—</h3>
            <p className="card-change">No playback quality data yet.</p>
          </div>
        ) : (
          rows.map((m) => (
            <div className="dashboard-card kpi-card" key={m.name}>
              <p className="card-label">{m.name}</p>
              <h3 className="card-value">{m.value}</h3>
              <p className="card-change">
                {m.change} vs last week · Target {m.target}
              </p>
            </div>
          ))
        )}
      </section>
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Session drill-down</h2>
          <span className="status-pill neutral">Session drill-down</span>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Deep session views live in your analytics tools once playback data is connected.
        </p>
      </div>
    </FeaturePageShell>
  )
}
