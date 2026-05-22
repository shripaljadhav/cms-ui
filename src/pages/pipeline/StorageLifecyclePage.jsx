import { useCallback, useEffect, useState } from 'react'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import { createStoragePolicy, listStoragePolicies, patchStoragePolicy } from '../../lib/pipelineApi'

const NAME_MAX = 200
const CONTENT_TYPE_MAX = 120

export default function StorageLifecyclePage() {
  const [policies, setPolicies] = useState([])
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [actionError, setActionError] = useState(null)

  const [name, setName] = useState('')
  const [tier, setTier] = useState('warm')
  const [triggerDays, setTriggerDays] = useState('30')
  const [contentType, setContentType] = useState('all')
  const [policyStatus, setPolicyStatus] = useState('active')
  const [saving, setSaving] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)

  const load = useCallback(async (signal) => {
    setActionError(null)
    setFetchError(null)
    setLoading(true)
    try {
      const rows = await listStoragePolicies({ signal })
      if (signal?.aborted) return
      setPolicies(Array.isArray(rows) ? rows : [])
    } catch (err) {
      if (err?.name === 'AbortError') return
      setPolicies([])
      setFetchError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const submit = async (e) => {
    e.preventDefault()
    const trimmedName = name.trim()
    const days = Number.parseInt(triggerDays, 10)
    if (!trimmedName || Number.isNaN(days) || days < 0) {
      setActionError('Name and a non-negative trigger (days) are required.')
      return
    }
    if (trimmedName.length > NAME_MAX) {
      setActionError(`Name must be at most ${NAME_MAX} characters.`)
      return
    }
    const ct = contentType.trim()
    if (ct.length > CONTENT_TYPE_MAX) {
      setActionError(`Content type must be at most ${CONTENT_TYPE_MAX} characters.`)
      return
    }
    setSaving(true)
    setActionError(null)
    try {
      await createStoragePolicy({
        name: trimmedName,
        tier,
        triggerDays: days,
        contentType: ct || 'all',
        status: policyStatus || 'active',
      })
      setName('')
      setTier('warm')
      setTriggerDays('30')
      setContentType('all')
      setPolicyStatus('active')
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onStatusChange = async (id, next, current) => {
    if (next === current) return
    setUpdatingId(id)
    setActionError(null)
    try {
      await patchStoragePolicy(id, { status: next })
      await load(undefined)
    } catch (err) {
      setActionError(getApiErrorMessage(err))
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Media pipeline"
      title="Storage & lifecycle"
      subtitle="When media moves between storage tiers and how long it is retained—applied automatically from the policies below."
      actions={null}
    >
      {(fetchError || actionError) && (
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
          {fetchError ? (
            <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.5rem' }}>
              {fetchError}
            </p>
          ) : null}
          {actionError ? (
            <p className="page-subtitle" style={{ color: '#fecaca', margin: fetchError ? '0 0 0' : 0 }}>
              {actionError}
            </p>
          ) : null}
          {fetchError ? (
            <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => load(undefined)}>
              Retry
            </button>
          ) : null}
        </div>
      )}

      <div className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <h2>Add policy</h2>
        </div>
        <form onSubmit={submit} className="form-section">
          <div className="form-grid-2">
            <div className="form-field">
              <FieldLabel htmlFor="st-name" hint={H.storage.name}>Name</FieldLabel>
              <input
                id="st-name"
                type="text"
                value={name}
                maxLength={NAME_MAX}
                onChange={(e) => setName(e.target.value)}
                placeholder="Master files — warm tier"
                autoComplete="off"
                required
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="st-tier" hint={H.storage.tier}>Tier</FieldLabel>
              <select id="st-tier" value={tier} onChange={(e) => setTier(e.target.value)}>
                <option value="hot">hot</option>
                <option value="warm">warm</option>
                <option value="cold">cold</option>
                <option value="archive">archive</option>
              </select>
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="st-days" hint={H.storage.triggerDays}>Trigger (days)</FieldLabel>
              <input
                id="st-days"
                type="number"
                min={0}
                max={36500}
                step={1}
                value={triggerDays}
                onChange={(e) => setTriggerDays(e.target.value)}
                required
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="st-ctype" hint={H.storage.contentType}>Content type</FieldLabel>
              <input
                id="st-ctype"
                type="text"
                value={contentType}
                maxLength={CONTENT_TYPE_MAX}
                onChange={(e) => setContentType(e.target.value)}
                placeholder="all"
                autoComplete="off"
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="st-status" hint={H.storage.status}>Status</FieldLabel>
              <select id="st-status" value={policyStatus} onChange={(e) => setPolicyStatus(e.target.value)}>
                <option value="active">active</option>
                <option value="paused">paused</option>
              </select>
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="primary-btn" disabled={saving}>
              {saving ? 'Saving…' : 'Create policy'}
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Policies</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Storage lifecycle policies</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Tier</th>
                <th scope="col">After (days)</th>
                <th scope="col">Content type</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : fetchError ? (
                <tr>
                  <td colSpan={5}>Policies could not be loaded.</td>
                </tr>
              ) : policies.length === 0 ? (
                <tr>
                  <td colSpan={5}>No storage policies yet. Use the form above to add your first policy.</td>
                </tr>
              ) : (
                policies.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.tier}</td>
                    <td>{row.triggerDays}</td>
                    <td>{row.contentType}</td>
                    <td>
                      <select
                        id={`st-policy-status-${row.id}`}
                        aria-label={`Status for policy ${row.name}`}
                        className="table-inline-select"
                        disabled={updatingId === row.id}
                        value={row.status ?? 'active'}
                        onChange={(e) => onStatusChange(row.id, e.target.value, row.status ?? 'active')}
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
    </FeaturePageShell>
  )
}
