import { useCallback, useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createSsaiConfig, deleteSsaiConfig, updateSsaiConfig } from '../../lib/monetizationApi'

const STR_MAX = 200

export default function SSAIConfigPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/monetization/ssai')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [property, setProperty] = useState('')
  const [adServer, setAdServer] = useState('')
  const [breakStyle, setBreakStyle] = useState('')
  const [beacon, setBeacon] = useState('')
  const [status, setStatus] = useState('Active')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setProperty('')
    setAdServer('')
    setBreakStyle('')
    setBeacon('')
    setStatus('Active')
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
    setProperty(row.property ?? '')
    setAdServer(row.adServer ?? '')
    setBreakStyle(row.breakStyle ?? '')
    setBeacon(row.beacon ?? '')
    setStatus(row.status ?? 'Active')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const surf = property.trim()
    const ads = adServer.trim()
    const br = breakStyle.trim()
    const bc = beacon.trim()
    if (!surf || !ads || !br || !bc) {
      setFormError('Surface, ad server, break style, and measurement are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = {
        property: surf,
        adServer: ads,
        breakStyle: br,
        beacon: bc,
        status: status.trim() || 'Active',
      }
      if (editingId) {
        await updateSsaiConfig(editingId, body)
      } else {
        await createSsaiConfig(body)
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

  const exportSsaiJson = useCallback(() => {
    const blob = new Blob([JSON.stringify(rows, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ssai-configs-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [rows])

  const testVastUrl = useCallback(() => {
    const raw = window.prompt('Paste an ad tag URL to open in a new tab (read-only check):')
    if (raw == null) return
    const u = raw.trim()
    if (!u) return
    let parsed
    try {
      parsed = new URL(u)
    } catch {
      window.alert('That does not look like a valid URL.')
      return
    }
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      window.alert('Only http(s) URLs are allowed.')
      return
    }
    window.open(u, '_blank', 'noopener,noreferrer')
  }, [])

  const onDelete = async (id) => {
    if (!window.confirm('Remove this SSAI configuration?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteSsaiConfig(id)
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
      eyebrow="Monetization"
      title="SSAI & ad breaks"
      subtitle="Ad insertion and break patterns for broadcast-style streams."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" onClick={exportSsaiJson} disabled={loading || rows.length === 0}>
            Download SSAI settings
          </button>
          <button type="button" className="secondary-btn" onClick={testVastUrl} title="Opens the URL in a new browser tab">
            Test VAST URL
          </button>
          <button type="button" className="primary-btn" onClick={toggleForm}>
            {showForm ? 'Close form' : 'Add SSAI property'}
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
            <h2>{editingId ? 'Edit SSAI property' : 'Add SSAI property'}</h2>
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
            Surface identifiers must be unique for your organization (e.g. <code>web</code>, <code>tvos</code>).
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="ssai-surface" hint={H.ssai.surface}>
                  Surface
                </FieldLabel>
                <input
                  id="ssai-surface"
                  type="text"
                  value={property}
                  maxLength={STR_MAX}
                  onChange={(e) => setProperty(e.target.value)}
                  placeholder="web"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="ssai-ad" hint={H.ssai.adServer}>
                  Ad server
                </FieldLabel>
                <input
                  id="ssai-ad"
                  type="text"
                  value={adServer}
                  maxLength={STR_MAX}
                  onChange={(e) => setAdServer(e.target.value)}
                  placeholder="GAM / partner"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="ssai-break" hint={H.ssai.breakStyle}>
                  Break style
                </FieldLabel>
                <input
                  id="ssai-break"
                  type="text"
                  value={breakStyle}
                  maxLength={STR_MAX}
                  onChange={(e) => setBreakStyle(e.target.value)}
                  placeholder="Mid-roll · 2 pods"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="ssai-beacon" hint={H.ssai.measurement}>
                  Measurement
                </FieldLabel>
                <input
                  id="ssai-beacon"
                  type="text"
                  value={beacon}
                  maxLength={STR_MAX}
                  onChange={(e) => setBeacon(e.target.value)}
                  placeholder="OM SDK · IAS"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="ssai-status" hint={H.ssai.status}>
                  Status
                </FieldLabel>
                <input
                  id="ssai-status"
                  type="text"
                  value={status}
                  maxLength={64}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="Active"
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create configuration'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Properties</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">SSAI properties</caption>
            <thead>
              <tr>
                <th scope="col">Surface</th>
                <th scope="col">Ad server</th>
                <th scope="col">Break style</th>
                <th scope="col">Measurement</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>SSAI configuration could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No SSAI configurations yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.property}</td>
                    <td>{row.adServer}</td>
                    <td>{row.breakStyle}</td>
                    <td>{row.beacon}</td>
                    <td>
                      <span className="status-chip active">{row.status}</span>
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
