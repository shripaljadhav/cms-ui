import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createCatchupPolicy, deleteCatchupPolicy, updateCatchupPolicy } from '../../lib/distributionApi'

const STR_MAX = 200

export default function CatchupDVRPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/distribution/catchup')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [region, setRegion] = useState('')
  const [windowStr, setWindowStr] = useState('')
  const [dvrHours, setDvrHours] = useState('')
  const [policy, setPolicy] = useState('')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setRegion('')
    setWindowStr('')
    setDvrHours('')
    setPolicy('')
    setFormError(null)
  }

  const toggleForm = () => {
    if (showForm) {
      clearForm()
      setShowForm(false)
    } else {
      clearForm()
      setShowForm(true)
    }
  }

  const startEdit = (row) => {
    setEditingId(row.id)
    setRegion(row.region ?? '')
    setWindowStr(row.window ?? '')
    setDvrHours(row.dvrHours ?? '')
    setPolicy(row.policy ?? '')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const r = region.trim()
    const w = windowStr.trim()
    const d = dvrHours.trim()
    const p = policy.trim()
    if (!r || !w || !d || !p) {
      setFormError('Region, catch-up window, cloud DVR hours, and policy notes are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = { region: r, window: w, dvrHours: d, policy: p }
      if (editingId) {
        await updateCatchupPolicy(editingId, body)
      } else {
        await createCatchupPolicy(body)
      }
      clearForm()
      setShowForm(false)
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const exportPoliciesJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `catchup-dvr-policies-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [rows])

  const onDelete = async (id) => {
    if (!window.confirm('Remove this regional policy?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteCatchupPolicy(id)
      if (editingId === id) {
        clearForm()
        setShowForm(false)
      }
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Distribution"
      title="Catch-up & cloud DVR"
      subtitle="Replay windows, recording hours, and concurrency policies per region and content type."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={exportPoliciesJson}
            disabled={loading || rows.length === 0}
            title="Download catch-up and DVR policy settings for your records"
          >
            Download policies
          </button>
          <button type="button" className="primary-btn" onClick={toggleForm}>
            {showForm ? 'Close form' : 'Add policy'}
          </button>
        </div>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      {formError && !showForm ? (
        <div
          className="dashboard-card"
          role="alert"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {formError}
          </p>
        </div>
      ) : null}

      {showForm ? (
        <div className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingId ? 'Edit policy' : 'Add policy'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearForm()
                setShowForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Region codes must be unique for your organization (e.g. <code>IN</code>, <code>EU</code>).
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="cu-region" hint={H.catchup.region}>Region</FieldLabel>
                <input
                  id="cu-region"
                  type="text"
                  value={region}
                  maxLength={STR_MAX}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="IN"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cu-window" hint={H.catchup.window}>Catch-up window</FieldLabel>
                <input
                  id="cu-window"
                  type="text"
                  value={windowStr}
                  maxLength={STR_MAX}
                  onChange={(e) => setWindowStr(e.target.value)}
                  placeholder="7 days"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cu-dvr" hint={H.catchup.cloudDvr}>Cloud DVR</FieldLabel>
                <input
                  id="cu-dvr"
                  type="text"
                  value={dvrHours}
                  maxLength={STR_MAX}
                  onChange={(e) => setDvrHours(e.target.value)}
                  placeholder="50 hrs · 3 concurrent"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="cu-policy" hint={H.catchup.policy}>Notes</FieldLabel>
                <input
                  id="cu-policy"
                  type="text"
                  value={policy}
                  maxLength={STR_MAX}
                  onChange={(e) => setPolicy(e.target.value)}
                  placeholder="Sports blackout · premium only"
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create policy'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Regional policies</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Catch-up and DVR policies</caption>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">Catch-up window</th>
                <th scope="col">Cloud DVR</th>
                <th scope="col">Notes</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5}>Policies could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No catch-up policies yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.region}</td>
                    <td>{row.window}</td>
                    <td>{row.dvrHours}</td>
                    <td>{row.policy}</td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <button type="button" className="secondary-btn" onClick={() => startEdit(row)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={deletingId === row.id}
                          onClick={() => void onDelete(row.id)}
                        >
                          {deletingId === row.id ? 'Removing…' : 'Remove'}
                        </button>
                      </div>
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
