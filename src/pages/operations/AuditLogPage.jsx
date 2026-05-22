import { useCallback, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { buildTenantQuery } from '../../lib/tenantQuery'
import { downloadAuthenticatedExport, getApiErrorMessage } from '../../lib/api'

export default function AuditLogPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/audit', { extraQuery: { limit: 100 } })
  const [exportBusy, setExportBusy] = useState(false)
  const [exportError, setExportError] = useState(null)

  const runExport = useCallback(async (format) => {
    setExportError(null)
    setExportBusy(true)
    try {
      const qs = buildTenantQuery({ format, limit: 10000 })
      await downloadAuthenticatedExport(`/api/audit/export?${qs}`, `audit-export.${format === 'json' ? 'json' : 'csv'}`)
    } catch (e) {
      setExportError(getApiErrorMessage(e))
    } finally {
      setExportBusy(false)
    }
  }, [])

  return (
    <FeaturePageShell
      eyebrow="Operations"
      title="Audit log"
      subtitle="Who changed what in your organization. Export a filtered report when you need a record."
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
        <div className="section-header">
          <h2>Recent events</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Audit events</caption>
            <thead>
              <tr>
                <th scope="col">Time</th>
                <th scope="col">Actor</th>
                <th scope="col">Action</th>
                <th scope="col">Target</th>
                <th scope="col">IP</th>
                <th scope="col">Request ID</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>Events could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No audit events yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={`${row.time}-${row.action}-${row.actor}`}>
                    <td>{row.time}</td>
                    <td>{row.actor}</td>
                    <td>{row.action}</td>
                    <td>{row.target}</td>
                    <td>{row.ip}</td>
                    <td>
                      <span className="mono-badge" style={{ fontSize: '0.75rem' }}>
                        {row.requestId ?? '—'}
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
