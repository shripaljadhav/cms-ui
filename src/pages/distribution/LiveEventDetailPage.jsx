import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { apiGet, apiPatch, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function LiveEventDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [ev, setEv] = useState(null)
  const [metrics, setMetrics] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [actionErr, setActionErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const [incident, setIncident] = useState({ description: '', loggedBy: 'operator' })
  const [vodTargetContentId, setVodTargetContentId] = useState('')
  const [vodQueued, setVodQueued] = useState(null)

  const q = () => buildTenantQuery()

  useEffect(() => {
    setVodQueued(null)
  }, [id])

  const load = async () => {
    setError(null)
    setLoading(true)
    try {
      const data = await apiGet(`/api/distribution/live-events/${id}?${q()}`)
      setEv(data)
    } catch (e) {
      setEv(null)
      setError(getApiErrorMessage(e))
    } finally {
      setLoading(false)
    }
  }

  const loadMetrics = async () => {
    try {
      const m = await apiGet(`/api/distribution/live-events/${id}/metrics?${q()}`)
      setMetrics(m)
    } catch {
      setMetrics(null)
    }
  }

  useEffect(() => {
    load()
  }, [id])

  useEffect(() => {
    if (ev?.status !== 'live') {
      loadMetrics()
      return undefined
    }
    loadMetrics()
    const t = setInterval(loadMetrics, 10000)
    return () => clearInterval(t)
  }, [ev?.status, id])

  const transition = async (transitionKey) => {
    setBusy(true)
    setActionErr(null)
    try {
      await apiPost(`/api/distribution/live-events/${id}/transitions?${q()}`, { transition: transitionKey })
      await load()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const toggleCheck = async (itemId, completed) => {
    setActionErr(null)
    try {
      await apiPatch(`/api/distribution/live-events/${id}/checklist/${itemId}?${q()}`, { completed })
      await load()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    }
  }

  const submitIncident = async (e) => {
    e.preventDefault()
    setBusy(true)
    setActionErr(null)
    try {
      await apiPost(`/api/distribution/live-events/${id}/incidents?${q()}`, {
        description: incident.description.trim(),
        loggedBy: incident.loggedBy.trim() || 'operator',
      })
      setIncident({ description: '', loggedBy: 'operator' })
      await load()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const vod = async () => {
    const cid = vodTargetContentId.trim()
    if (!cid) {
      setActionErr('Enter the VOD catalog content ID to package into (e.g. CNT-1002).')
      return
    }
    setBusy(true)
    setActionErr(null)
    try {
      const data = await apiPost(`/api/distribution/live-events/${id}/vod-conversion?${q()}`, { contentId: cid })
      if (data?.jobId) {
        setVodQueued({ jobId: data.jobId, contentId: cid })
      } else {
        setVodQueued(null)
      }
      await load()
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Live event operations"
      title={ev?.title ?? 'Live event'}
      subtitle="Pre-show checklist, state transitions, live metrics, incidents, and post-show VOD conversion."
      actions={
        <Link className="secondary-btn" to="/distribution/live-events">
          All events
        </Link>
      }
    >
      {error ? <FetchErrorBanner message={error} onRetry={load} /> : null}
      {actionErr ? <FetchErrorBanner message={actionErr} onRetry={() => setActionErr(null)} /> : null}

      {vodQueued ? (
        <div className="dashboard-card" style={{ marginBottom: 16, borderColor: 'rgba(34,197,94,0.35)' }}>
          <p className="page-subtitle" style={{ margin: 0 }}>
            <strong>live_vod</strong> job queued: <code className="mono-badge">{vodQueued.jobId}</code> on title{' '}
            <code className="mono-badge">{vodQueued.contentId}</code>.{' '}
            <button
              type="button"
              className="text-action"
              onClick={() => navigate(`/content/${vodQueued.contentId}/processing`)}
            >
              Open pipeline
            </button>
            {' · '}
            <Link className="text-action" to={`/content/${vodQueued.contentId}#playback-decision-preview`}>
              Playback preview
            </Link>
          </p>
        </div>
      ) : null}

      {loading ? <p>Loading…</p> : null}

      {!loading && ev ? (
        <>
          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <p>
              <strong>State:</strong> <span className="status-chip">{ev.status}</span> · <strong>Start:</strong>{' '}
              {new Date(ev.scheduledStart).toLocaleString()}
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 12 }}>
              {ev.status === 'planned' ? (
                <button type="button" className="primary-btn" disabled={busy} onClick={() => transition('startPreShow')}>
                  Start pre-show
                </button>
              ) : null}
              {ev.status === 'pre_show' ? (
                <button type="button" className="primary-btn" disabled={busy} onClick={() => transition('goLive')}>
                  Go live
                </button>
              ) : null}
              {ev.status === 'live' ? (
                <button type="button" className="primary-btn" disabled={busy} onClick={() => transition('endEvent')}>
                  End event
                </button>
              ) : null}
              {ev.status === 'post_show' || ev.status === 'archived' ? (
                <>
                  {ev.status === 'post_show' ? (
                    <button type="button" className="primary-btn" disabled={busy} onClick={() => transition('archiveComplete')}>
                      Archive
                    </button>
                  ) : null}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 280 }}>
                    <CatalogTitlePicker
                      optional={false}
                      value={vodTargetContentId}
                      onChange={setVodTargetContentId}
                      hint={H.liveEvents.vodTarget}
                      label="VOD target title"
                      placeholder="Search catalog title for live-to-VOD…"
                    />
                  </div>
                  <button type="button" className="secondary-btn" disabled={busy} onClick={vod}>
                    Queue VOD conversion
                  </button>
                </>
              ) : null}
              {ev.status !== 'cancelled' && ev.status !== 'archived' ? (
                <button type="button" className="secondary-btn" disabled={busy} onClick={() => transition('cancel')}>
                  Cancel
                </button>
              ) : null}
            </div>
            <p className="page-subtitle" style={{ marginTop: 12, marginBottom: 0, maxWidth: 720 }}>
              Same <strong>live_vod</strong> job from catalog: open the target title → <strong>Pipeline jobs</strong> (title details or
              processing view) → <strong>Queue live_vod job</strong> and paste this event&apos;s id from the URL bar.
            </p>
          </div>

          <div className="dashboard-card" style={{ marginBottom: 24 }}>
            <h2 className="section-header">Pre-event checklist</h2>
            <ul style={{ listStyle: 'none', padding: 0 }}>
              {(ev.checklist || []).map((c) => (
                <li key={c.id} style={{ marginBottom: 8, display: 'flex', alignItems: 'center', gap: 12 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1 }} title={H.liveEvents.checklist}>
                    <input
                      type="checkbox"
                      checked={c.completed}
                      disabled={busy}
                      onChange={(e) => toggleCheck(c.id, e.target.checked)}
                    />
                    <span>
                      {c.label} {c.required ? <span className="section-eyebrow">(required)</span> : null}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </div>

          {ev.status === 'live' ? (
            <div className="dashboard-card" style={{ marginBottom: 24 }}>
              <h2 className="section-header">Live ops (10s metrics refresh)</h2>
              {metrics ? (
                <p>
                  Concurrent: <strong>{metrics.concurrentViewers}</strong> · Peak: <strong>{metrics.peakConcurrency}</strong> · CDN Mbps:{' '}
                  <strong>{metrics.cdnEgressMbps?.toFixed?.(1) ?? metrics.cdnEgressMbps}</strong> · Error rate:{' '}
                  <strong>{metrics.errorRate?.toFixed?.(4) ?? metrics.errorRate}</strong>
                  {metrics.sampleCount != null ? (
                    <>
                      {' '}
                      · Samples: <strong>{metrics.sampleCount}</strong>
                    </>
                  ) : null}
                </p>
              ) : (
                <p>Loading metrics…</p>
              )}
              <form onSubmit={submitIncident} style={{ marginTop: 16 }}>
                <div>
                  <FieldLabel hint={H.liveEvents.incidentLog}>Incident log</FieldLabel>
                  <textarea
                    value={incident.description}
                    onChange={(e) => setIncident({ ...incident, description: e.target.value })}
                    rows={2}
                    placeholder="Describe incident…"
                  />
                </div>
                <button type="submit" className="secondary-btn" disabled={busy || !incident.description.trim()}>
                  Log incident
                </button>
              </form>
            </div>
          ) : null}

          {ev.incidents?.length ? (
            <div className="dashboard-card" style={{ marginBottom: 24 }}>
              <h2 className="section-header">Incident log</h2>
              <ul>
                {ev.incidents.map((i) => (
                  <li key={i.id}>
                    {new Date(i.createdAt).toLocaleString()} — {i.description} ({i.loggedBy})
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      ) : null}
    </FeaturePageShell>
  )
}
