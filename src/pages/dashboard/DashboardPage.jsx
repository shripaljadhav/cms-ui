import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import FieldLabel, { HintIcon } from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'
import { apiGet, getApiErrorMessage } from '../../lib/api'
import { listContent } from '../../lib/contentApi'
import { liveEventIdFromPipelineJob } from '../../lib/pipelineJobLinks'
import { buildTenantQuery } from '../../lib/tenantQuery'
import { demoFlowSteps } from '../../config/demoFlow'
import { useDemoFlow } from '../../context/DemoFlowContext'
import { PRODUCT_UI } from '../../config/productUi'

function formatUpdated(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return '—'
  }
}

const DEMO_QUICK_ACTION_PATHS = new Set(demoFlowSteps.map((s) => s.path))

export default function DashboardPage() {
  const navigate = useNavigate()
  const { demoFlowOnly } = useDemoFlow()
  const [content, setContent] = useState([])
  const [jobs, setJobs] = useState([])
  const [revenueRows, setRevenueRows] = useState([])
  const [healthOk, setHealthOk] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    const qs = buildTenantQuery()
    try {
      const [c, j, rev, h] = await Promise.allSettled([
        listContent({ signal }),
        apiGet(`/api/pipeline/jobs?${qs}`, { signal }),
        apiGet(`/api/insights/revenue-breakdown?${qs}`, { signal }),
        apiGet('/health', { signal }),
      ])

      const aborted =
        signal?.aborted ||
        (c.status === 'rejected' && c.reason?.name === 'AbortError') ||
        (j.status === 'rejected' && j.reason?.name === 'AbortError') ||
        (rev.status === 'rejected' && rev.reason?.name === 'AbortError') ||
        (h.status === 'rejected' && h.reason?.name === 'AbortError')
      if (aborted) return

      let errMsg = null
      if (c.status === 'fulfilled') {
        setContent(Array.isArray(c.value) ? c.value : [])
      } else {
        setContent([])
        errMsg = getApiErrorMessage(c.reason)
      }
      if (j.status === 'fulfilled') {
        setJobs(Array.isArray(j.value) ? j.value : [])
      } else {
        setJobs([])
        const m = getApiErrorMessage(j.reason)
        errMsg = errMsg ? `${errMsg}; ${m}` : m
      }
      if (rev.status === 'fulfilled') {
        setRevenueRows(Array.isArray(rev.value) ? rev.value : [])
      } else {
        setRevenueRows([])
        const m = getApiErrorMessage(rev.reason)
        errMsg = errMsg ? `${errMsg}; ${m}` : m
      }
      if (h.status === 'fulfilled' && h.value && typeof h.value === 'object' && h.value.ok === true) {
        setHealthOk(true)
      } else {
        setHealthOk(false)
      }
      setError(errMsg)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const stats = useMemo(() => {
    const total = content.length
    const active = content.filter((x) => String(x.status).toLowerCase() === 'active').length
    const published = content.filter((x) => String(x.publishingStatus).toLowerCase() === 'published').length
    const processing = jobs.filter((x) => {
      const s = String(x.status).toLowerCase()
      return s === 'queued' || s === 'running'
    }).length
    const failed = jobs.filter((x) => String(x.status).toLowerCase() === 'failed').length
    return { total, active, published, processing, failed }
  }, [content, jobs])

  const recentContent = useMemo(() => {
    return [...content]
      .sort((a, b) => {
        const ta = new Date(a.updatedAt || 0).getTime()
        const tb = new Date(b.updatedAt || 0).getTime()
        return tb - ta
      })
      .slice(0, 8)
  }, [content])

  const topContent = useMemo(() => {
    return [...content]
      .filter((x) => x.performanceRevenue || x.performanceMetric)
      .sort((a, b) => {
        const pa = parseFloat(String(a.performanceRevenue || '').replace(/[^\d.]/g, '')) || 0
        const pb = parseFloat(String(b.performanceRevenue || '').replace(/[^\d.]/g, '')) || 0
        return pb - pa
      })
      .slice(0, 5)
  }, [content])

  const recentPipelineJobs = useMemo(() => {
    return [...jobs]
      .sort((a, b) => {
        const ta = new Date(a.updatedAt || 0).getTime()
        const tb = new Date(b.updatedAt || 0).getTime()
        return tb - ta
      })
      .slice(0, 8)
  }, [jobs])

  const kpis = PRODUCT_UI
    ? [
        { label: 'Catalog titles', hint: H.dashboard.catalogTitles, value: loading ? '…' : String(stats.total) },
        { label: 'Published', hint: H.dashboard.published, value: loading ? '…' : String(stats.published) },
        { label: 'Active', hint: H.dashboard.active, value: loading ? '…' : String(stats.active) },
        {
          label: 'Pipeline in flight',
          hint: H.dashboard.pipelineInFlight,
          value: loading ? '…' : String(stats.processing),
        },
      ]
    : [
        {
          label: 'Catalog titles',
          hint: H.dashboard.catalogTitles,
          value: loading ? '…' : String(stats.total),
          change: 'All titles in catalog',
        },
        {
          label: 'Published',
          hint: H.dashboard.published,
          value: loading ? '…' : String(stats.published),
          change: 'Visible to viewers when entitled',
        },
        {
          label: 'Active',
          hint: H.dashboard.active,
          value: loading ? '…' : String(stats.active),
          change: 'Marked active for merchandising',
        },
        {
          label: 'Pipeline in flight',
          hint: H.dashboard.pipelineInFlight,
          value: loading ? '…' : String(stats.processing),
          change: 'Queued or processing now',
        },
      ]

  const quickActionsAll = [
    { label: 'Create Content', path: '/content/create' },
    { label: 'Ingest jobs', path: '/pipeline/ingest' },
    { label: 'Rights & windows', path: '/catalog/rights' },
    { label: 'Review Moderation', path: '/moderation' },
    { label: 'Live events', path: '/distribution/live-events' },
    { label: 'QoE dashboard', path: '/insights/qoe' },
    { label: 'Feature flags', path: '/platform/flags' },
  ]

  const quickActions = useMemo(() => {
    if (!PRODUCT_UI || !demoFlowOnly) return quickActionsAll
    return quickActionsAll.filter((item) => DEMO_QUICK_ACTION_PATHS.has(item.path))
  }, [demoFlowOnly])

  return (
    <div className="dashboard-page">
      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      <section className="kpi-grid">
        {kpis.map((item) => (
          <div className="dashboard-card kpi-card" key={item.label}>
            <FieldLabel className="card-label" hint={item.hint}>
              {item.label}
            </FieldLabel>
            <h3 className="card-value">{item.value}</h3>
            {item.change ? <p className="card-change">{item.change}</p> : null}
          </div>
        ))}
      </section>

      <section className={PRODUCT_UI ? 'dashboard-stack' : 'dashboard-main-grid'}>
        <div className={`dashboard-card ${PRODUCT_UI ? '' : 'dashboard-card-large'}`}>
          <div className="section-header">
            <h2>{PRODUCT_UI ? 'Pipeline jobs' : 'Pipeline'}</h2>
            <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
              <button type="button" className="text-action" onClick={() => navigate('/pipeline/ingest')}>
                Full queue
              </button>
              {!PRODUCT_UI ? (
                <button type="button" className="secondary-btn" onClick={() => navigate('/content')}>
                  Open Library
                </button>
              ) : null}
            </div>
          </div>

          <div className="table-wrap" style={{ marginTop: '0.5rem' }}>
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Type</th>
                  <th>Content</th>
                  <th>Source</th>
                  <th>Status</th>
                  <th>Updated</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={5}>Loading…</td>
                  </tr>
                ) : recentPipelineJobs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="page-subtitle">
                      No pipeline jobs yet. Uploads and live VOD packaging appear here.
                    </td>
                  </tr>
                ) : (
                  recentPipelineJobs.map((row) => {
                    const liveEvId = liveEventIdFromPipelineJob(row)
                    return (
                      <tr key={row.id}>
                        <td>{row.type}</td>
                        <td>
                          <Link className="text-action" to={`/content/${row.contentId}/processing`}>
                            <span className="mono-badge">{row.contentId}</span>
                          </Link>
                        </td>
                        <td className="page-subtitle" style={{ fontSize: 13 }}>
                          {row.type === 'live_vod' && liveEvId ? (
                            <Link className="text-action" to={`/distribution/live-events/${liveEvId}`}>
                              Live event
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>
                          <span className={`status-chip ${String(row.status ?? '').toLowerCase()}`}>{row.status}</span>
                        </td>
                        <td>{formatUpdated(row.updatedAt)}</td>
                      </tr>
                    )
                  })
                )}
              </tbody>
            </table>
          </div>

        </div>

        {PRODUCT_UI ? (
          <div className="dashboard-card dashboard-toolbar-card">
            <div className="quick-action-grid">
              {quickActions.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  className="secondary-btn quick-action-btn"
                  onClick={() => navigate(item.path)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div className="dashboard-side-stack">
            <div className="dashboard-card">
              <div className="section-header">
                <h2>Moderation queue</h2>
                <button type="button" className="text-action" onClick={() => navigate('/moderation')}>
                  Open Queue
                </button>
              </div>
              <p className="page-subtitle" style={{ marginTop: 0 }}>Open the queue to review flagged items.</p>
            </div>

            <div className="dashboard-card">
              <div className="section-header">
                <h2>Quick actions</h2>
              </div>
              <div className="quick-action-grid">
                {quickActions.map((item) => (
                  <button
                    key={item.label}
                    type="button"
                    className="secondary-btn quick-action-btn"
                    onClick={() => navigate(item.path)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </section>

      <section className="dashboard-bottom-grid">
        <div className="dashboard-card">
          <div className="section-header">
            <h2>Recent catalog updates</h2>
          </div>

          <div className="table-wrap">
            <table className="dashboard-table">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Type</th>
                  <th>Status</th>
                  <th>Region</th>
                  <th>Updated</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={6}>Loading…</td>
                  </tr>
                ) : recentContent.length === 0 ? (
                  <tr>
                    <td colSpan={6}>No titles in catalog yet.</td>
                  </tr>
                ) : (
                  recentContent.map((item) => (
                    <tr key={item.id}>
                      <td>{item.title}</td>
                      <td>{item.type}</td>
                      <td>
                        <span className={`status-chip ${String(item.status ?? '').toLowerCase()}`}>{item.status}</span>
                      </td>
                      <td>{item.region}</td>
                      <td>{formatUpdated(item.updatedAt)}</td>
                      <td>
                        <button type="button" className="text-action" onClick={() => navigate(`/content/${item.id}`)}>
                          Open
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="dashboard-card">
          <div className="section-header">
            <h2 className="section-title-with-hint">
              Top titles by revenue signal
              <HintIcon hint={H.dashboard.topTitlesRevenue} />
            </h2>
          </div>

          {topContent.length === 0 ? (
            <p className="page-subtitle" style={{ margin: '0.5rem 0 0' }}>
              No title-level revenue yet. Ingest analytics events or connect ClickHouse to populate rankings.
            </p>
          ) : (
            <div className="rank-list">
              {topContent.map((item, index) => (
                <button
                  type="button"
                  className="rank-item rank-action-card"
                  key={item.id}
                  onClick={() => navigate(`/content/${item.id}`)}
                >
                  <div className="rank-index">#{index + 1}</div>
                  <div className="rank-content">
                    <h4>{item.title}</h4>
                    <p>{item.performanceMetric || '—'}</p>
                  </div>
                  <div className="rank-revenue">{item.performanceRevenue || '—'}</div>
                </button>
              ))}
            </div>
          )}
        </div>
      </section>

      {!PRODUCT_UI ? (
        <section className="dashboard-footer-grid">
          <div className="dashboard-card">
            <div className="section-header">
              <h2 className="section-title-with-hint">
                Revenue mix (30d)
                <HintIcon hint={H.dashboard.revenue30d} />
              </h2>
              <button type="button" className="text-action" onClick={() => navigate('/insights/revenue')}>
                Open insights
              </button>
            </div>

            <div className="mini-stats-grid">
              {loading ? (
                <div className="mini-stat">
                  <span>Loading…</span>
                  <strong>—</strong>
                </div>
              ) : revenueRows.length === 0 ? (
                <div className="mini-stat">
                  <span>No data</span>
                  <strong>—</strong>
                </div>
              ) : (
                revenueRows.slice(0, 4).map((row) => (
                  <div className="mini-stat" key={row.stream}>
                    <span>{row.stream}</span>
                    <strong>{row.amount}</strong>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="dashboard-card">
            <div className="section-header">
              <h2>Platform health</h2>
            </div>

            <div className="health-list">
              <div className="health-row">
                <span>
                  Control plane
                  <HintIcon hint={H.dashboard.controlPlaneHealth} className="health-hint" />
                </span>
                <strong className={healthOk ? 'success-text' : undefined}>{healthOk ? 'Reachable' : 'Unknown'}</strong>
              </div>
              <div className="health-row">
                <span>
                  Playback / CDN
                  <HintIcon hint={H.dashboard.playbackCdnHealth} className="health-hint" />
                </span>
                <strong>Connect playback telemetry</strong>
              </div>
              <div className="health-row">
                <span>
                  Observability
                  <HintIcon hint={H.dashboard.observabilityHealth} className="health-hint" />
                </span>
                <strong>Dashboards not linked</strong>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <section className="dashboard-footer-compact">
          <div className="revenue-summary-card" style={{ flex: '1 1 100%' }}>
            <h3 className="section-title-with-hint">
              Revenue (30d)
              <HintIcon hint={H.dashboard.revenue30d} />
            </h3>
            {loading ? (
              <span className="page-subtitle">Loading…</span>
            ) : revenueRows.length === 0 ? (
              <span className="page-subtitle">No revenue data yet. Ingest events or connect ClickHouse.</span>
            ) : (
              revenueRows.slice(0, 3).map((row) => (
                <span key={row.stream} className="revenue-summary-line">
                  {row.stream}: <strong>{row.amount}</strong>
                </span>
              ))
            )}
            <button
              type="button"
              className="text-action"
              style={{ marginTop: '0.5rem' }}
              onClick={() => navigate('/insights/revenue')}
            >
              Details
            </button>
          </div>
          <div className="dashboard-card dashboard-footer-strip">
            <FieldLabel className="card-label" hint={H.dashboard.apiHealth}>
              API
            </FieldLabel>
            <span className={healthOk ? 'success-text' : undefined}>{healthOk ? 'OK' : '—'}</span>
          </div>
        </section>
      )}
    </div>
  )
}
