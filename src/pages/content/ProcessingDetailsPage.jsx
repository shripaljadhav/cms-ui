import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import { getContentById } from '../../lib/contentApi'
import { liveEventIdFromPipelineJob } from '../../lib/pipelineJobLinks'
import LiveVodQueueControls from '../../components/pipeline/LiveVodQueueControls'
import { listPipelineJobs, retryFailedPipelineJobsForContent, retryPipelineJob } from '../../lib/pipelineApi'
import { PRODUCT_UI } from '../../config/productUi'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'

function normalizeProcessing(content) {
  const p = content?.processing
  if (!p || typeof p !== 'object') {
    return {
      jobId: '—',
      jobStatus: String(content?.status ?? '—'),
      triggeredBy: '—',
      startedAt: '—',
      steps: [],
      outputs: [],
      logs: [],
      fileSize: '—',
      codec: '—',
      duration: '—',
      pipelineStatus: '—',
      readiness: {
        playbackReady: '—',
        manifest: '—',
        drm: '—',
        publishEligible: '—',
      },
    }
  }
  const readiness =
    p.readiness && typeof p.readiness === 'object'
      ? {
          playbackReady: p.readiness.playbackReady ?? '—',
          manifest: p.readiness.manifest ?? '—',
          drm: p.readiness.drm ?? '—',
          publishEligible: p.readiness.publishEligible ?? '—',
        }
      : { playbackReady: '—', manifest: '—', drm: '—', publishEligible: '—' }
  return {
    jobId: p.jobId ?? '—',
    jobStatus: p.jobStatus ?? String(content?.status ?? '—'),
    triggeredBy: p.triggeredBy ?? '—',
    startedAt: p.startedAt ?? '—',
    steps: Array.isArray(p.steps) ? p.steps : [],
    outputs: Array.isArray(p.outputs) ? p.outputs : [],
    logs: Array.isArray(p.logs) ? p.logs : [],
    fileSize: p.fileSize ?? '—',
    codec: p.codec ?? '—',
    duration: p.duration ?? '—',
    pipelineStatus: p.pipelineStatus ?? '—',
    readiness,
  }
}

function ProcessingNotFound() {
  const navigate = useNavigate()

  return (
    <div className="processing-details-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Media pipeline</p>
            <h2 className="page-title">Processing job not found</h2>
            <p className="page-subtitle">We couldn&apos;t find this title in your library.</p>
          </div>

          <div className="page-header-actions">
            <button className="primary-btn" onClick={() => navigate('/content')}>
              Return to Library
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default function ProcessingDetailsPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [apiJobs, setApiJobs] = useState([])
  const [jobsLoading, setJobsLoading] = useState(false)
  const [jobsErr, setJobsErr] = useState(null)
  const [retrying, setRetrying] = useState(false)
  const [actionErr, setActionErr] = useState(null)
  const [actionOk, setActionOk] = useState(null)

  const load = useCallback(
    async (signal) => {
      setLoadError(null)
      setLoading(true)
      try {
        const row = await getContentById(id, { signal })
        if (signal?.aborted) return
        setContent(row)
      } catch (e) {
        if (e?.name === 'AbortError') return
        setContent(null)
        if (e?.status === 404) {
          setLoadError(null)
        } else {
          setLoadError(getApiErrorMessage(e))
        }
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [id],
  )

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const loadPipelineJobsApi = useCallback(async () => {
    if (!id) return
    setJobsLoading(true)
    setJobsErr(null)
    try {
      const rows = await listPipelineJobs({ contentId: id })
      setApiJobs(Array.isArray(rows) ? rows : [])
    } catch (e) {
      setJobsErr(getApiErrorMessage(e))
      setApiJobs([])
    } finally {
      setJobsLoading(false)
    }
  }, [id])

  useEffect(() => {
    if (!id) return
    void loadPipelineJobsApi()
  }, [id, loadPipelineJobsApi])

  if (loading) {
    return (
      <div className="processing-details-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Media pipeline</p>
              <h2 className="page-title">Loading…</h2>
              <p className="page-subtitle">Fetching latest processing logs and outputs.</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="processing-details-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Media pipeline</p>
              <h2 className="page-title">Could not load processing</h2>
              <p className="page-subtitle" role="alert" style={{ color: '#fecaca' }}>
                {loadError}
              </p>
            </div>
            <div className="page-header-actions">
              <button type="button" className="primary-btn" onClick={() => void load(undefined)}>
                Retry
              </button>
              <button type="button" className="secondary-btn" onClick={() => navigate('/content')}>
                Back to library
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (!content) {
    return <ProcessingNotFound />
  }

  const processing = normalizeProcessing(content)
  const failedJobCount = apiJobs.filter((j) => String(j.status).toLowerCase() === 'failed').length
  const canRetryJobs = failedJobCount > 0

  const onRetryFailedJobs = async () => {
    if (!id || !canRetryJobs) return
    setRetrying(true)
    setActionErr(null)
    setActionOk(null)
    try {
      const res = await retryFailedPipelineJobsForContent(id)
      setActionOk(`Queued ${res?.retried ?? failedJobCount} failed job(s) for retry.`)
      await loadPipelineJobsApi()
      await load(undefined)
    } catch (e) {
      setActionErr(getApiErrorMessage(e))
    } finally {
      setRetrying(false)
    }
  }

  const headerActions = (
    <>
      <button type="button" className="secondary-btn" onClick={() => navigate(`/content/${content.id}`)}>
        {PRODUCT_UI ? 'Back to title' : 'Open Content'}
      </button>
      <button
        type="button"
        className="primary-btn"
        disabled={retrying || !canRetryJobs}
        title={canRetryJobs ? 'Re-queue failed pipeline jobs' : 'No failed jobs to retry'}
        onClick={() => void onRetryFailedJobs()}
      >
        {retrying ? 'Retrying…' : canRetryJobs ? `Retry failed (${failedJobCount})` : 'Retry job'}
      </button>
    </>
  )

  const pageBody = (
    <>
      {actionErr ? <FetchErrorBanner message={actionErr} onRetry={() => setActionErr(null)} /> : null}
      {actionOk ? (
        <div className="dashboard-card" style={{ borderColor: 'rgba(13, 148, 136, 0.35)', background: 'rgba(13, 148, 136, 0.08)' }}>
          <p className="page-subtitle" style={{ margin: 0, color: '#047857' }}>
            {actionOk}
          </p>
        </div>
      ) : null}
      <div className="processing-details-layout">
        <div className="details-main-stack">
          <section className="dashboard-card">
            <div className="section-header">
              <div>
                <p className="section-eyebrow">Job summary</p>
                <h2>{processing.jobId}</h2>
                {PRODUCT_UI && processing.pipelineStatus !== '—' ? (
                  <p className="processing-live-status">
                    <span className="sticky-status-dot" aria-hidden="true" />
                    {processing.pipelineStatus}
                  </p>
                ) : null}
              </div>
              <span className={`status-chip ${String(content.status ?? '').toLowerCase()}`}>{processing.jobStatus}</span>
            </div>

            <div className="processing-summary-grid">
              <div className="processing-card">
                <span>Content</span>
                <strong>{content.title}</strong>
              </div>
              <div className="processing-card">
                <span>Content ID</span>
                <strong>{content.id}</strong>
              </div>
              <div className="processing-card">
                <span>Triggered By</span>
                <strong>{processing.triggeredBy}</strong>
              </div>
              <div className="processing-card">
                <span>Started At</span>
                <strong>{processing.startedAt}</strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Pipeline steps</h2>
            </div>

            <div className="pipeline-step-list">
              {processing.steps.length === 0 ? (
                <p className="page-subtitle">No processing steps are recorded for this title yet.</p>
              ) : (
                processing.steps.map((step, idx) => {
                  const st = String(step.status ?? '').toLowerCase().replace(/\s/g, '-')
                  return (
                    <div key={`${step.name ?? 'step'}-${idx}`} className="pipeline-step-row">
                      <div className="pipeline-step-left">
                        <span className={`pipeline-dot ${st}`} />
                        <div>
                          <h4>{step.name}</h4>
                          <p>{step.time}</p>
                        </div>
                      </div>

                      <span className={`status-chip ${String(step.status ?? '').toLowerCase()}`}>{step.status}</span>
                    </div>
                  )
                })
              )}
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Output assets</h2>
            </div>

            <div className="output-grid">
              {processing.outputs.length === 0 ? (
                <p className="page-subtitle">No output assets listed.</p>
              ) : (
                processing.outputs.map((item) => (
                  <div key={item.label} className="processing-card">
                    <span>{item.label}</span>
                    <strong>{item.value}</strong>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Logs</h2>
            </div>

            <div className="log-box">
              {processing.logs.length === 0 ? (
                <div className="log-line">No logs returned.</div>
              ) : (
                processing.logs.map((log) => (
                  <div key={log} className="log-line">
                    {log}
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Pipeline jobs</h2>
              <button type="button" className="text-action" disabled={jobsLoading} onClick={() => void loadPipelineJobsApi()}>
                {jobsLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
            {jobsErr ? (
              <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginBottom: 8 }}>
                {jobsErr}
              </p>
            ) : null}
            <LiveVodQueueControls contentId={id} onQueued={loadPipelineJobsApi} />
            {canRetryJobs ? (
              <p className="page-subtitle" style={{ margin: '0 0 8px' }}>
                <button type="button" className="text-action" disabled={retrying} onClick={() => void onRetryFailedJobs()}>
                  Retry all failed jobs
                </button>
              </p>
            ) : null}
            <div className="table-wrap">
              <table className="dashboard-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {jobsLoading && apiJobs.length === 0 ? (
                    <tr>
                      <td colSpan={5}>Loading…</td>
                    </tr>
                  ) : apiJobs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="page-subtitle">
                        No pipeline jobs for this title yet.
                      </td>
                    </tr>
                  ) : (
                    apiJobs.map((j) => {
                      const liveEvId = liveEventIdFromPipelineJob(j)
                      const isFailed = String(j.status).toLowerCase() === 'failed'
                      return (
                        <tr key={j.id}>
                          <td>{j.type}</td>
                          <td className="page-subtitle" style={{ fontSize: 13 }}>
                            {j.type === 'live_vod' && liveEvId ? (
                              <Link className="text-action" to={`/distribution/live-events/${liveEvId}`}>
                                Live event
                              </Link>
                            ) : (
                              '—'
                            )}
                          </td>
                          <td>
                            <span className={`status-chip ${String(j.status ?? '').toLowerCase()}`}>{j.status}</span>
                          </td>
                          <td>{j.progress ?? 0}%</td>
                          <td className="page-subtitle" style={{ fontSize: 12 }}>
                            {j.updatedAt
                              ? new Date(j.updatedAt).toLocaleString(undefined, {
                                  dateStyle: 'short',
                                  timeStyle: 'short',
                                })
                              : '—'}
                            {isFailed ? (
                              <>
                                {' · '}
                                <button
                                  type="button"
                                  className="text-action"
                                  disabled={retrying}
                                  onClick={async () => {
                                    setRetrying(true)
                                    setActionErr(null)
                                    try {
                                      await retryPipelineJob(j.id)
                                      setActionOk('Job queued for retry.')
                                      await loadPipelineJobsApi()
                                    } catch (e) {
                                      setActionErr(getApiErrorMessage(e))
                                    } finally {
                                      setRetrying(false)
                                    }
                                  }}
                                >
                                  Retry
                                </button>
                              </>
                            ) : null}
                          </td>
                        </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
            <p className="page-subtitle" style={{ marginTop: 12, marginBottom: 0 }}>
              <strong>live_vod</strong> rows link back to the live event that queued packaging into this catalog title.
            </p>
          </section>
        </div>

        <aside className="details-side-panel">
          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Source asset</h2>
            </div>

            <div className="job-info-box">
              <div className="job-info-row">
                <span>Filename</span>
                <strong>{content.sourceFile ?? '—'}</strong>
              </div>
              <div className="job-info-row">
                <span>File Size</span>
                <strong>{processing.fileSize}</strong>
              </div>
              <div className="job-info-row">
                <span>Codec</span>
                <strong>{processing.codec}</strong>
              </div>
              <div className="job-info-row">
                <span>Duration</span>
                <strong>{processing.duration}</strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Readiness</h2>
            </div>

            <div className="health-list">
              <div className="health-row">
                <span>Playback Ready</span>
                <strong className={processing.readiness.playbackReady === 'Yes' ? 'success-text' : ''}>
                  {processing.readiness.playbackReady}
                </strong>
              </div>
              <div className="health-row">
                <span>Master Manifest</span>
                <strong className={processing.readiness.manifest === 'Ready' ? 'success-text' : ''}>
                  {processing.readiness.manifest}
                </strong>
              </div>
              <div className="health-row">
                <span>DRM Complete</span>
                <strong>{processing.readiness.drm}</strong>
              </div>
              <div className="health-row">
                <span>Publish Eligible</span>
                <strong>{processing.readiness.publishEligible}</strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Actions</h2>
            </div>

            <div className="side-actions">
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={retrying || !canRetryJobs}
                onClick={() => void onRetryFailedJobs()}
              >
                {retrying ? 'Retrying…' : 'Retry failed jobs'}
              </button>
              <button className="secondary-btn full-width" onClick={() => navigate(`/content/${content.id}`)}>
                Open Metadata
              </button>
              {content.hasEpisodes && (
                <button
                  className="secondary-btn full-width"
                  onClick={() => navigate(`/content/${content.id}/episodes`)}
                >
                  Open Episode Manager
                </button>
              )}
            </div>
          </section>
        </aside>
      </div>

      {!PRODUCT_UI ? (
        <section className="sticky-action-bar">
          <div className="sticky-action-left">
            <span className={`sticky-status-dot ${content.status === 'Active' ? 'success-dot' : ''}`} />
            <span>{processing.pipelineStatus}</span>
          </div>

          <div className="sticky-action-right">
            <button type="button" className="secondary-btn" onClick={() => navigate(`/content/${content.id}`)}>
              Close
            </button>
            <button
              type="button"
              className="primary-btn"
              disabled={retrying || !canRetryJobs}
              onClick={() => void onRetryFailedJobs()}
            >
              {retrying ? 'Retrying…' : 'Retry failed jobs'}
            </button>
          </div>
        </section>
      ) : null}
    </>
  )

  if (PRODUCT_UI) {
    return (
      <FeaturePageShell title="Processing" actions={headerActions}>
        <div className="processing-details-page processing-details-page--studio">{pageBody}</div>
      </FeaturePageShell>
    )
  }

  return (
    <div className="processing-details-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Media pipeline</p>
            <h2 className="page-title">Processing Details</h2>
            <p className="page-subtitle">{content.title}</p>
          </div>
          <div className="page-header-actions">{headerActions}</div>
        </div>
      </section>
      {pageBody}
    </div>
  )
}
