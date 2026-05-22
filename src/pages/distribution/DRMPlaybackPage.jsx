import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createDrmPolicy, deleteDrmPolicy, updateDrmPolicy } from '../../lib/distributionApi'

const FIELD_MAX = 240

export default function DRMPlaybackPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/distribution/drm')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [label, setLabel] = useState('')
  const [devices, setDevices] = useState('')
  const [policy, setPolicy] = useState('')
  const [status, setStatus] = useState('On')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setLabel('')
    setDevices('')
    setPolicy('')
    setStatus('On')
    setFormError(null)
  }

  const toggleHeaderForm = () => {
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
    setLabel(row.label ?? '')
    setDevices(row.devices ?? '')
    setPolicy(row.policy ?? '')
    setStatus(row.status ?? 'On')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const l = label.trim()
    const d = devices.trim()
    const p = policy.trim()
    const s = status.trim()
    if (!l || !d || !p || !s) {
      setFormError('All fields are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const payload = { label: l, devices: d, policy: p, status: s }
      if (editingId) {
        await updateDrmPolicy(editingId, payload)
      } else {
        await createDrmPolicy(payload)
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

  const exportDrmJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `drm-profiles-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [rows])

  const onDelete = async (id) => {
    if (!window.confirm('Remove this DRM profile?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteDrmPolicy(id)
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
      title="DRM & key management"
      subtitle="Multi-DRM license routing, device security levels, key rotation handoffs, and encryption for packaged streams."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button
            type="button"
            className="secondary-btn"
            onClick={exportDrmJson}
            disabled={loading || rows.length === 0}
            title="Download DRM profile settings for your records (key rotation stays with your security team)"
          >
            Download DRM profiles
          </button>
          <button type="button" className="primary-btn" onClick={toggleHeaderForm}>
            {showForm ? 'Close form' : 'Add DRM profile'}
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
            <h2>{editingId ? 'Edit DRM profile' : 'New DRM profile'}</h2>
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
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="drm-label" hint={H.drm.label}>
                  System / label
                </FieldLabel>
                <input
                  id="drm-label"
                  type="text"
                  value={label}
                  maxLength={FIELD_MAX}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="Widevine L1"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="drm-status" hint={H.drm.status}>
                  Status
                </FieldLabel>
                <select id="drm-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="On">On</option>
                  <option value="Off">Off</option>
                  <option value="Planned">Planned</option>
                </select>
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="drm-devices" hint={H.drm.devices}>
                  Devices
                </FieldLabel>
                <input
                  id="drm-devices"
                  type="text"
                  value={devices}
                  maxLength={FIELD_MAX}
                  onChange={(e) => setDevices(e.target.value)}
                  placeholder="Android TV, mobile"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="drm-policy" hint={H.drm.policy}>
                  Policy
                </FieldLabel>
                <input
                  id="drm-policy"
                  type="text"
                  value={policy}
                  maxLength={FIELD_MAX}
                  onChange={(e) => setPolicy(e.target.value)}
                  placeholder="4K requires L1"
                  required
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create profile'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>DRM providers</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">DRM providers</caption>
            <thead>
              <tr>
                <th scope="col">System</th>
                <th scope="col">Devices</th>
                <th scope="col">Policy</th>
                <th scope="col">Status</th>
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
                  <td colSpan={5}>DRM configuration could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No DRM profiles yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.label}</td>
                    <td>{row.devices}</td>
                    <td>{row.policy}</td>
                    <td>
                      <span
                        className={`status-chip ${String(row.status ?? '')
                          .toLowerCase()
                          .replace(/\s+/g, '-')}`}
                      >
                        {row.status}
                      </span>
                    </td>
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
