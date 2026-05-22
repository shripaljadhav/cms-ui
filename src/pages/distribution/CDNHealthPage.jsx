import { useState } from 'react'
import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { getApiErrorMessage } from '../../lib/api'
import { recordCdnFailoverEvent } from '../../lib/distributionApi'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

function formatSampledAt(iso) {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return String(iso)
  }
}

export default function CDNHealthPage() {
  const health = useTenantApiList('/api/distribution/cdn/health')
  const failover = useTenantApiList('/api/distribution/cdn/failover-log')
  const cost = useTenantApiObject('/api/distribution/cdn/cost-estimate')

  const [drillFrom, setDrillFrom] = useState('')
  const [drillTo, setDrillTo] = useState('')
  const [drillReason, setDrillReason] = useState('operator_drill')
  const [drillBusy, setDrillBusy] = useState(false)
  const [drillErr, setDrillErr] = useState(null)

  const refreshAll = () => {
    health.retry()
    failover.retry()
    cost.retry()
  }

  const submitDrill = async (e) => {
    e.preventDefault()
    setDrillBusy(true)
    setDrillErr(null)
    try {
      await recordCdnFailoverEvent({
        fromProviderId: drillFrom.trim() || null,
        toProviderId: drillTo.trim() || null,
        reason: drillReason.trim() || 'operator_drill',
      })
      failover.retry()
    } catch (ex) {
      setDrillErr(getApiErrorMessage(ex))
    } finally {
      setDrillBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Distribution"
      title="Delivery health"
      subtitle="Per-provider samples (refreshed on each load), cost estimate, and failover audit log."
      actions={
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="primary-btn" onClick={refreshAll} disabled={health.loading}>
            {health.loading ? 'Refreshing…' : 'Refresh all'}
          </button>
          <Link className="secondary-btn" to="/distribution/cdn">
            CDN config
          </Link>
        </div>
      }
    >
      <p className="page-subtitle" style={{ marginBottom: 16 }}>
        To see how a title maps to a CDN with your routing rules and overrides, open it from the library and use{' '}
        <strong>Playback preview</strong> on the title page.
      </p>

      <FetchErrorBanner message={health.error} onRetry={health.retry} />
      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Per-provider health</h2>
        <p className="page-subtitle" style={{ marginBottom: 12 }}>
          Metrics update whenever you refresh this page. Live telemetry will replace these samples when connected.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Cache hit</th>
                <th>Error rate</th>
                <th>p95 ms</th>
                <th>Egress GB (mo)</th>
                <th>Sampled</th>
              </tr>
            </thead>
            <tbody>
              {health.loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : health.rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No providers to sample. Add providers under Multi-CDN configuration.</td>
                </tr>
              ) : (
                health.rows.map((h) => (
                  <tr key={h.providerId}>
                    <td>{h.name}</td>
                    <td>{(h.cacheHitRatio * 100).toFixed(1)}%</td>
                    <td>{(h.errorRate * 100).toFixed(3)}%</td>
                    <td>{h.p95LatencyMs}</td>
                    <td>{h.egressGBMonth?.toLocaleString?.() ?? h.egressGBMonth}</td>
                    <td className="page-subtitle" style={{ fontSize: 13 }}>
                      {formatSampledAt(h.sampledAt)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Failover & steering log</h2>
        <FetchErrorBanner message={failover.error} onRetry={failover.retry} />
        {drillErr ? (
          <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginBottom: 12 }}>
            {drillErr}
          </p>
        ) : null}
        <form className="form-grid" style={{ marginBottom: 16 }} onSubmit={submitDrill}>
          <div>
            <FieldLabel hint={H.cdnHealth.fromProvider}>From provider ID (optional)</FieldLabel>
            <input value={drillFrom} onChange={(e) => setDrillFrom(e.target.value)} placeholder="cuid…" />
          </div>
          <div>
            <FieldLabel hint={H.cdnHealth.toProvider}>To provider ID (optional)</FieldLabel>
            <input value={drillTo} onChange={(e) => setDrillTo(e.target.value)} placeholder="cuid…" />
          </div>
          <div style={{ gridColumn: '1 / -1' }}>
            <FieldLabel hint={H.cdnHealth.reason}>Reason</FieldLabel>
            <input value={drillReason} onChange={(e) => setDrillReason(e.target.value)} required />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="secondary-btn" disabled={drillBusy}>
              {drillBusy ? 'Recording…' : 'Record failover / drill event'}
            </button>
          </div>
        </form>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>When</th>
                <th>Reason</th>
                <th>From</th>
                <th>To</th>
              </tr>
            </thead>
            <tbody>
              {failover.loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : failover.rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No events yet.</td>
                </tr>
              ) : (
                failover.rows.map((ev) => (
                  <tr key={ev.id}>
                    <td className="page-subtitle" style={{ fontSize: 13 }}>
                      {formatSampledAt(ev.createdAt)}
                    </td>
                    <td>{ev.reason}</td>
                    <td className="mono-badge" style={{ fontSize: 12 }}>
                      {ev.fromProviderId ?? '—'}
                    </td>
                    <td className="mono-badge" style={{ fontSize: 12 }}>
                      {ev.toProviderId ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Cost estimate</h2>
        <FetchErrorBanner message={cost.error} onRetry={cost.retry} />
        {cost.loading ? (
          <p>Loading…</p>
        ) : cost.data ? (
          <>
            <p>
              <strong>Month:</strong> {cost.data.month} · <strong>Total egress GB:</strong>{' '}
              {cost.data.totalEgressGB?.toLocaleString?.()}
            </p>
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Provider</th>
                    <th>Est. cost</th>
                    <th>$/GB</th>
                  </tr>
                </thead>
                <tbody>
                  {(cost.data.byProvider || []).map((b) => (
                    <tr key={b.providerId}>
                      <td>{b.name}</td>
                      <td>{b.estimatedCost}</td>
                      <td>{b.costPerGB}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        ) : null}
      </div>
    </FeaturePageShell>
  )
}
