import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { apiGet, apiPost, getApiErrorMessage } from '../../lib/api'
import { humanizeFieldKey } from '../../lib/operatorFormat'
import { buildTenantQuery } from '../../lib/tenantQuery'

export default function PartnerDetailPage() {
  const { id } = useParams()
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [testResult, setTestResult] = useState(null)
  const [testErr, setTestErr] = useState(null)

  const load = async () => {
    setError(null)
    setLoading(true)
    try {
      const q = buildTenantQuery()
      const res = await apiGet(`/api/platform/partners/${id}?${q}`)
      setData(res)
    } catch (e) {
      setData(null)
      setError(getApiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load when id changes
  }, [id])

  const testPush = async () => {
    setTestErr(null)
    setTestResult(null)
    try {
      const q = buildTenantQuery()
      const res = await apiPost(`/api/platform/partners/${id}/feed/test?${q}`, {})
      setTestResult(res && typeof res === 'object' ? res : { result: res })
    } catch (e) {
      setTestErr(getApiErrorMessage(e))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Partner & syndication"
      title={data?.name ?? 'Partner'}
      subtitle="Profile, feeds, syndication agreements, and test-push."
      actions={
        <Link className="secondary-btn" to="/platform/partners">
          Back to list
        </Link>
      }
    >
      {error ? <FetchErrorBanner message={error} onRetry={load} /> : null}
      {loading ? <p>Loading…</p> : null}
      {!loading && data ? (
        <>
          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <h2 className="section-header">Profile</h2>
            <p>
              <strong>Region:</strong> {data.region} · <strong>Integration key:</strong> <code>{data.apiKey}</code>
            </p>
            <p>
              <strong>Access scope:</strong> {(data.accessScope || []).join(', ') || '—'}
            </p>
          </div>
          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <h2 className="section-header">Feeds</h2>
            <button type="button" className="secondary-btn" onClick={testPush}>
              Test push
            </button>
            {testErr ? <FetchErrorBanner message={testErr} onRetry={() => setTestErr(null)} /> : null}
            {testResult ? (
              <div style={{ marginTop: 12 }}>
                <p className="page-subtitle" style={{ marginBottom: 8 }}>
                  Test push completed. Summary:
                </p>
                <div className="asset-info-table">
                  {Object.entries(testResult).map(([k, v]) => (
                    <div className="asset-info-row" key={k}>
                      <span>{humanizeFieldKey(k)}</span>
                      <strong>{typeof v === 'object' && v !== null ? JSON.stringify(v) : String(v)}</strong>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
            <div className="table-wrap" style={{ marginTop: 16 }}>
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Format</th>
                    <th>Destination URL</th>
                    <th>Last push</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.feeds || []).length === 0 ? (
                    <tr>
                      <td colSpan={3}>No feeds.</td>
                    </tr>
                  ) : (
                    data.feeds.map((f) => (
                      <tr key={f.id}>
                        <td>{f.format}</td>
                        <td>{f.endpointUrl ?? '—'}</td>
                        <td>{f.lastPushedAt ? new Date(f.lastPushedAt).toLocaleString() : '—'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
          <div className="dashboard-card">
            <h2 className="section-header">Agreements</h2>
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Regions</th>
                    <th>Revenue %</th>
                    <th>Start</th>
                    <th>End</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data.agreements || []).length === 0 ? (
                    <tr>
                      <td colSpan={5}>No agreements.</td>
                    </tr>
                  ) : (
                    data.agreements.map((a) => (
                      <tr key={a.id}>
                        <td>{(a.regions || []).join(', ')}</td>
                        <td>{a.revenueShare}</td>
                        <td>{new Date(a.startDate).toLocaleDateString()}</td>
                        <td>{a.endDate ? new Date(a.endDate).toLocaleDateString() : '—'}</td>
                        <td>{a.status}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </FeaturePageShell>
  )
}
