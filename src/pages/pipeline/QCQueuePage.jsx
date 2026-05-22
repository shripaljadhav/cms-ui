import { useCallback, useEffect, useState } from 'react'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import { createQcPolicy, listPipelineJobs, listQcPolicies, patchQcPolicy } from '../../lib/pipelineApi'

const NAME_MAX = 200

function parseChecks(raw) {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export default function QCQueuePage() {
  const [policies, setPolicies] = useState([])
  const [qcJobs, setQcJobs] = useState([])
  const [policiesLoading, setPoliciesLoading] = useState(true)
  const [jobsLoading, setJobsLoading] = useState(true)
  const [policiesError, setPoliciesError] = useState(null)
  const [jobsError, setJobsError] = useState(null)
  const [actionError, setActionError] = useState(null)

  const [name, setName] = useState('')
  const [checksRaw, setChecksRaw] = useState('loudness, black_frames')
  const [blockPublish, setBlockPublish] = useState(true)
  const [policyStatus, setPolicyStatus] = useState('active')
  const [saving, setSaving] = useState(false)
  const [updatingPolicyId, setUpdatingPolicyId] = useState(null)

  const load = useCallback(async (signal) => {
    setActionError(null)
    setPoliciesError(null)
    setJobsError(null)
    setPoliciesLoading(true)
    setJobsLoading(true)
    try {
      const results = await Promise.allSettled([listQcPolicies({ signal }), listPipelineJobs({ signal })])
      const [pRes, jRes] = results
      const aborted =
        (pRes.status === 'rejected' && pRes.reason?.name === 'AbortError') ||
        (jRes.status === 'rejected' && jRes.reason?.name === 'AbortError') ||
        signal?.aborted
      if (aborted) return

      if (pRes.status === 'fulfilled') {
        setPolicies(Array.isArray(pRes.value) ? pRes.value : [])
      } else {
        setPolicies([])
        setPoliciesError(getApiErrorMessage(pRes.reason))
      }

      if (jRes.status === 'fulfilled') {
        const all = Array.isArray(jRes.value) ? jRes.value : []
        setQcJobs(all.filter((j) => j.type === 'qc'))
      } else {
        setQcJobs([])
        setJobsError(getApiErrorMessage(jRes.reason))
      }
    } finally {
      if (!signal?.aborted) {
        setPoliciesLoading(false)
        setJobsLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const submitPolicy = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const checks = parseChecks(checksRaw)
    if (!trimmedName || checks.length === 0) {
      setActionError('Policy name and at least one check are required.')
      return
    }
    if (trimmedName.length > NAME_MAX) {
      setActionError(`Name must be at most ${NAME_MAX} characters.`)
      return
    }
    setSaving(true)
    setActionError(null)
    try {
      await createQcPolicy({
        name: trimmedName,
        checks,
        blockPublish,
        status: policyStatus || 'active',
      })
      setName('')
      setChecksRaw('loudness, black_frames')
      setBlockPublish(true)
      setPolicyStatus('active')
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onPolicyStatusChange = async (id, next, current) => {
    if (next === current) return
    setUpdatingPolicyId(id)
    setActionError(null)
    try {
      await patchQcPolicy(id, { status: next })
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setUpdatingPolicyId(null)
    }
  }

  const fetchFailed = policiesError && jobsError

  return (
    <FeaturePageShell
      eyebrow="Media pipeline"
      title="QC queue"
      subtitle="Quality checks applied before titles go live."
      actions={null}
    >
      {(policiesError || jobsError || actionError) && (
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
          {fetchFailed ? (
            <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
              Unable to load quality-control data. {policiesError} / {jobsError}
            </p>
          ) : (
            <>
              {policiesError ? (
                <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.5rem' }}>
                  Policies: {policiesError}
                </p>
              ) : null}
              {jobsError ? (
                <p className="page-subtitle" style={{ color: '#fecaca', margin: policiesError ? '0 0 0.5rem' : '0 0 0.5rem' }}>
                  Jobs: {jobsError}
                </p>
              ) : null}
              {actionError ? (
                <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
                  {actionError}
                </p>
              ) : null}
            </>
          )}
          {(policiesError || jobsError) && (
            <button
              type="button"
              className="secondary-btn"
              style={{ marginTop: '0.75rem' }}
              onClick={() => {
                const ac = new AbortController()
                load(ac.signal)
              }}
            >
              Retry
            </button>
          )}
        </div>
      )}

      <div className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <h2>QC policies</h2>
        </div>
        <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
          Checks are validated server-side as lowercase slugs (e.g. loudness, black_frames, caption_sync, resolution).
        </p>

        <form onSubmit={submitPolicy} className="form-section" style={{ marginBottom: '1.25rem' }}>
          <div className="form-grid-2">
            <div className="form-field">
              <FieldLabel htmlFor="qc-name" hint={H.qc.name}>Name</FieldLabel>
              <input
                id="qc-name"
                type="text"
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="Default VOD QC"
                autoComplete="off"
                required
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="qc-checks" hint={H.qc.checks}>Checks (comma-separated)</FieldLabel>
              <input
                id="qc-checks"
                type="text"
                value={checksRaw}
                onChange={(e) => setChecksRaw(e.target.value)}
                placeholder="loudness, black_frames"
                autoComplete="off"
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="qc-status" hint={H.qc.status}>Status</FieldLabel>
              <select id="qc-status" value={policyStatus} onChange={(e) => setPolicyStatus(e.target.value)}>
                <option value="active">active</option>
                <option value="paused">paused</option>
              </select>
            </div>
            <div className="form-field" style={{ display: 'flex', alignItems: 'flex-end' }}>
              <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', flexWrap: 'wrap' }}>
                <input
                  id="qc-block"
                  type="checkbox"
                  checked={blockPublish}
                  onChange={(e) => setBlockPublish(e.target.checked)}
                />
                <FieldLabel htmlFor="qc-block" hint={H.qc.blockPublish}>
                  Block publish on failure
                </FieldLabel>
              </div>
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Add policy'}
            </button>
          </div>
        </form>

        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Quality-control policies</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Checks</th>
                <th scope="col">Block publish</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {policiesLoading ? (
                <tr>
                  <td colSpan={4}>Loading policies…</td>
                </tr>
              ) : policiesError ? (
                <tr>
                  <td colSpan={4}>Policies could not be loaded.</td>
                </tr>
              ) : policies.length === 0 ? (
                <tr>
                  <td colSpan={4}>No QC policies yet. Use the form above to add your first policy.</td>
                </tr>
              ) : (
                policies.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{Array.isArray(row.checks) ? row.checks.join(', ') : '—'}</td>
                    <td>{row.blockPublish ? 'Yes' : 'No'}</td>
                    <td>
                      <select
                        id={`qc-policy-status-${row.id}`}
                        aria-label={`Status for policy ${row.name}`}
                        className="table-inline-select"
                        disabled={updatingPolicyId === row.id}
                        value={row.status ?? 'active'}
                        onChange={(e) => onPolicyStatusChange(row.id, e.target.value, row.status ?? 'active')}
                      >
                        <option value="active">active</option>
                        <option value="paused">paused</option>
                      </select>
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
          <h2>QC jobs</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Pipeline jobs of type qc</caption>
            <thead>
              <tr>
                <th scope="col">Job ID</th>
                <th scope="col">Content</th>
                <th scope="col">Progress</th>
                <th scope="col">Status</th>
                <th scope="col">Updated</th>
              </tr>
            </thead>
            <tbody>
              {jobsLoading ? (
                <tr>
                  <td colSpan={5}>Loading jobs…</td>
                </tr>
              ) : jobsError ? (
                <tr>
                  <td colSpan={5}>Jobs could not be loaded.</td>
                </tr>
              ) : qcJobs.length === 0 ? (
                <tr>
                  <td colSpan={5}>No quality jobs yet.</td>
                </tr>
              ) : (
                qcJobs.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="mono-badge">{row.id}</span>
                    </td>
                    <td>
                      <span className="mono-badge">{row.contentId}</span>
                    </td>
                    <td>{row.progress ?? 0}%</td>
                    <td>
                      <span className={`status-chip ${String(row.status ?? '').toLowerCase()}`}>{row.status}</span>
                    </td>
                    <td>{row.updatedAt ? new Date(row.updatedAt).toLocaleString() : '—'}</td>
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
