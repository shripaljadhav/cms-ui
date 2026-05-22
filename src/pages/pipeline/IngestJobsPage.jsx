import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import { listContent } from '../../lib/contentApi'
import { liveEventIdFromPipelineJob } from '../../lib/pipelineJobLinks'
import { createPipelineJobForContent, listPipelineJobs } from '../../lib/pipelineApi'

const JOB_TYPES = [
  { value: 'ingest', label: 'Ingest' },
  { value: 'transcode', label: 'Transcode' },
  { value: 'package', label: 'Package' },
  { value: 'qc', label: 'QC' },
]

export default function IngestJobsPage() {
  const [jobs, setJobs] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [showCreate, setShowCreate] = useState(false)
  const [catalog, setCatalog] = useState([])
  const [catalogLoading, setCatalogLoading] = useState(false)
  const [createContentId, setCreateContentId] = useState('')
  const [createType, setCreateType] = useState('ingest')
  const [createInputUri, setCreateInputUri] = useState('')
  const [createSaving, setCreateSaving] = useState(false)
  const [createError, setCreateError] = useState(null)
  const [createSuccess, setCreateSuccess] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const rows = await listPipelineJobs({ signal })
      if (signal?.aborted) return
      setJobs(Array.isArray(rows) ? rows : [])
    } catch (err) {
      if (err?.name === 'AbortError') return
      setJobs([])
      setError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  useEffect(() => {
    if (!showCreate) return undefined
    const ac = new AbortController()
    setCatalogLoading(true)
    listContent({ signal: ac.signal, limit: 500 })
      .then((data) => {
        if (!ac.signal.aborted) setCatalog(Array.isArray(data) ? data : [])
      })
      .catch(() => {
        if (!ac.signal.aborted) setCatalog([])
      })
      .finally(() => {
        if (!ac.signal.aborted) setCatalogLoading(false)
      })
    return () => ac.abort()
  }, [showCreate])

  const submitCreateJob = async (e) => {
    e.preventDefault()
    setCreateError(null)
    setCreateSuccess(null)
    if (!createContentId.trim()) {
      setCreateError('Select a catalog title.')
      return
    }
    setCreateSaving(true)
    try {
      const body = { type: createType }
      const uri = createInputUri.trim()
      if (uri) body.inputUri = uri
      const job = await createPipelineJobForContent(createContentId.trim(), body)
      setCreateSuccess(`Job ${job?.id ?? ''} queued.`)
      setShowCreate(false)
      setCreateContentId('')
      setCreateInputUri('')
      setCreateType('ingest')
      await load(undefined)
    } catch (err) {
      setCreateError(getApiErrorMessage(err))
    } finally {
      setCreateSaving(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Media pipeline"
      title="Ingest jobs"
      subtitle="Video preparation work queued for your library."
      actions={
        <button type="button" className="primary-btn" onClick={() => setShowCreate((v) => !v)}>
          {showCreate ? 'Close' : 'Queue job'}
        </button>
      }
    >
      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {error}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => load(undefined)}>
            Retry
          </button>
        </div>
      ) : null}

      {showCreate ? (
        <div className="dashboard-card" style={{ marginBottom: '1rem' }}>
          <div className="section-header">
            <h2>Queue pipeline job</h2>
          </div>
          <form onSubmit={submitCreateJob} className="form-section">
            {createError ? (
              <p className="page-subtitle" role="alert" style={{ color: '#f87171' }}>
                {createError}
              </p>
            ) : null}
            {createSuccess ? (
              <p className="page-subtitle" style={{ color: '#86efac' }}>
                {createSuccess}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field full-span">
                <FieldLabel htmlFor="pj-content" hint={H.ingest.content}>
                  Catalog title
                </FieldLabel>
                {catalogLoading ? (
                  <p className="page-subtitle">Loading catalog…</p>
                ) : (
                  <select
                    id="pj-content"
                    value={createContentId}
                    onChange={(e) => setCreateContentId(e.target.value)}
                    required
                  >
                    <option value="">Select title…</option>
                    {catalog.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.title ?? c.id} ({c.id})
                      </option>
                    ))}
                  </select>
                )}
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pj-type" hint={H.ingest.type}>
                  Job type
                </FieldLabel>
                <select id="pj-type" value={createType} onChange={(e) => setCreateType(e.target.value)}>
                  {JOB_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pj-uri" hint={H.ingest.uri}>
                  Input URI (optional)
                </FieldLabel>
                <input
                  id="pj-uri"
                  type="text"
                  value={createInputUri}
                  onChange={(e) => setCreateInputUri(e.target.value)}
                  placeholder="s3://bucket/key or live-archive:eventId"
                />
              </div>
            </div>
            <button type="submit" className="primary-btn" disabled={createSaving || catalogLoading}>
              {createSaving ? 'Queuing…' : 'Queue job'}
            </button>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Queue</h2>
          <button type="button" className="secondary-btn" disabled={loading} onClick={() => void load(undefined)}>
            Refresh
          </button>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Media pipeline jobs</caption>
            <thead>
              <tr>
                <th scope="col">Job ID</th>
                <th scope="col">Type</th>
                <th scope="col">Content</th>
                <th scope="col">Source</th>
                <th scope="col">Progress</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={7}>Jobs could not be loaded.</td>
                </tr>
              ) : jobs.length === 0 ? (
                <tr>
                  <td colSpan={7}>
                    No jobs in the queue yet. Queue a job above or upload from Create / title detail.
                  </td>
                </tr>
              ) : (
                jobs.map((row) => {
                  const liveEvId = liveEventIdFromPipelineJob(row)
                  return (
                    <tr key={row.id}>
                      <td>
                        <span className="mono-badge">{row.id}</span>
                      </td>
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
                          row.inputUri ?? '—'
                        )}
                      </td>
                      <td>{row.progress ?? 0}%</td>
                      <td>
                        <span className={`status-chip ${String(row.status ?? '').toLowerCase()}`}>{row.status}</span>
                      </td>
                      <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—'}</td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </FeaturePageShell>
  )
}
