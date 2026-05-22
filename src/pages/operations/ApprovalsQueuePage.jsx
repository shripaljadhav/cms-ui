import { useEffect, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiGet, apiPatch, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'

export default function ApprovalsQueuePage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/approvals')
  const [busyId, setBusyId] = useState(null)
  const [actionErr, setActionErr] = useState(null)
  const [governance, setGovernance] = useState(null)
  const q = () => buildTenantQuery()

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const qs = buildTenantQuery()
        const g = await apiGet(`/api/approvals/governance?${qs}`)
        if (!cancelled) setGovernance(g)
      } catch {
        if (!cancelled) setGovernance(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  const approve = async (id) => {
    setBusyId(id)
    setActionErr(null)
    try {
      await apiPatch(`/api/approvals/${id}/approve?${q()}`, {
        reviewNote: 'Approved in queue',
      })
      retry()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  const reject = async (id) => {
    const note = window.prompt('Rejection note?', '') ?? ''
    setBusyId(id)
    setActionErr(null)
    try {
      await apiPatch(`/api/approvals/${id}/reject?${q()}`, { reviewNote: note })
      retry()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="IAM & governance"
      title="Approval queue"
      subtitle="A second person must approve sensitive configuration changes before they take effect."
    >
      {governance?.requireApprovalForSensitiveConfig ? (
        <p className="page-subtitle" style={{ marginBottom: '0.75rem', color: '#fcd34d' }}>
          <strong>Strict approvals on:</strong> some settings can only change through this queue and must be approved by
          someone else in your organization.
        </p>
      ) : null}
      <FetchErrorBanner message={error} onRetry={retry} />
      {actionErr ? <FetchErrorBanner message={actionErr} onRetry={() => setActionErr(null)} /> : null}

      <div className="dashboard-card">
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Action</th>
                <th>Target</th>
                <th>Status</th>
                <th>Requested by</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>Nothing waiting for approval.</td>
                </tr>
              ) : (
                rows.map((r) => (
                  <tr key={r.id}>
                    <td>{r.action}</td>
                    <td>
                      {r.targetType} {r.targetId}
                    </td>
                    <td>{r.status}</td>
                    <td>{r.requestedBy}</td>
                    <td>{new Date(r.createdAt).toLocaleString()}</td>
                    <td>
                      {r.status === 'requested' ? (
                        <div style={{ display: 'flex', gap: 6 }}>
                          <button type="button" className="primary-btn" disabled={busyId === r.id} onClick={() => approve(r.id)}>
                            Approve
                          </button>
                          <button type="button" className="secondary-btn" disabled={busyId === r.id} onClick={() => reject(r.id)}>
                            Reject
                          </button>
                        </div>
                      ) : (
                        '—'
                      )}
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
