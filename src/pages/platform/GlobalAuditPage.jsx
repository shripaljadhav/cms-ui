import { useCallback, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { downloadAuthenticatedExport, getApiErrorMessage } from '../../lib/api'

export default function GlobalAuditPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/audit/global')
  const [exportBusy, setExportBusy] = useState(false)
  const [exportError, setExportError] = useState(null)

  const runExport = useCallback(async (format) => {
    setExportError(null)
    setExportBusy(true)
    try {
      const qs = new URLSearchParams({ format, limit: '10000' }).toString()
      await downloadAuthenticatedExport(`/api/audit/global/export?${qs}`, `audit-global.${format === 'json' ? 'json' : 'csv'}`)
    } catch (e) {
      setExportError(getApiErrorMessage(e))
    } finally {
      setExportBusy(false)
    }
  }, [])

  return (
    <FeaturePageShell
      eyebrow="Platform operations"
      title="Global audit log"
      subtitle="Export activity across all organizations for compliance and investigations."
      actions={
        <span className="page-header-actions">
          <button type="button" className="secondary-btn" disabled={exportBusy} onClick={() => runExport('csv')}>
            {exportBusy ? 'Exporting…' : 'Export CSV'}
          </button>
          <button type="button" className="secondary-btn" disabled={exportBusy} onClick={() => runExport('json')}>
            Download full report
          </button>
        </span>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {exportError ? (
        <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginBottom: '0.75rem' }}>
          {exportError}
        </p>
      ) : null}
      <div className="dashboard-card">
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Time</th>
                <th>Organization</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Target</th>
                <th>Request ID</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No events.</td>
                </tr>
              ) : (
                rows.map((r, i) => (
                  <tr key={`${r.time}-${r.action}-${i}`}>
                    <td>{r.time}</td>
                    <td>
                      <code>{r.tenantKey}</code>
                    </td>
                    <td>{r.actor}</td>
                    <td>{r.action}</td>
                    <td>{r.target}</td>
                    <td>
                      <span className="mono-badge" style={{ fontSize: '0.75rem' }}>
                        {r.requestId ?? '—'}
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
