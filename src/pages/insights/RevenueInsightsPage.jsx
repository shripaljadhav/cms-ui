import { useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { PRODUCT_UI } from '../../config/productUi'
import { useTenantApiList } from '../../hooks/useTenantApiList'

function escapeCsvCell(value) {
  const t = String(value ?? '')
  if (/[",\r\n]/.test(t)) return `"${t.replace(/"/g, '""')}"`
  return t
}

function revenueRowsToCsv(rows) {
  const cols = ['stream', 'amount', 'share', 'trend']
  const header = cols.map(escapeCsvCell).join(',')
  const lines = rows.map((row) => cols.map((c) => escapeCsvCell(row[c])).join(','))
  return [header, ...lines].join('\r\n')
}

export default function RevenueInsightsPage() {
  const navigate = useNavigate()
  const { rows, loading, error, retry } = useTenantApiList('/api/insights/revenue-breakdown')

  const downloadCsv = useCallback(() => {
    if (!rows.length) return
    const blob = new Blob([revenueRowsToCsv(rows)], { type: 'text/csv;charset=utf-8' })
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'revenue-breakdown.csv'
    a.click()
    URL.revokeObjectURL(a.href)
  }, [rows])

  return (
    <FeaturePageShell
      eyebrow="Insights"
      title="Revenue intelligence"
      subtitle="SVOD renewals vs AVOD vs TVOD mix, ARPU, churn, and LTV—aligned with finance exports."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary-btn"
            disabled={loading || !!error || rows.length === 0}
            onClick={downloadCsv}
          >
            Download CSV
          </button>
          {!PRODUCT_UI ? (
            <button
              type="button"
              className="primary-btn"
              onClick={() => navigate('/analytics#scheduled-reports')}
              title="Open Analytics → scheduled reports"
            >
              Schedule report
            </button>
          ) : null}
        </div>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Streams</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Revenue breakdown</caption>
            <thead>
              <tr>
                <th scope="col">Stream</th>
                <th scope="col">Amount</th>
                <th scope="col">Share</th>
                <th scope="col">Trend</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={4}>Revenue data could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No revenue breakdown yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.stream}>
                    <td>{row.stream}</td>
                    <td>{row.amount}</td>
                    <td>{row.share}</td>
                    <td>
                      <span className="status-pill success">{row.trend}</span>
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
