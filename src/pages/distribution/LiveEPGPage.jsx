import { useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createLiveChannel, deleteLiveChannel, updateLiveChannel } from '../../lib/distributionApi'

const STR_MAX = 200

export default function LiveEPGPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/distribution/live/channels')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [type, setType] = useState('')
  const [epgId, setEpgId] = useState('')
  const [adBreak, setAdBreak] = useState('')
  const [status, setStatus] = useState('Active')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setName('')
    setType('')
    setEpgId('')
    setAdBreak('')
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
    setName(row.name ?? '')
    setType(row.type ?? '')
    setEpgId(row.epgId ?? '')
    setAdBreak(row.adBreak ?? '')
    setStatus(row.status ?? 'Active')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const n = name.trim()
    const t = type.trim()
    const eid = epgId.trim()
    const ab = adBreak.trim()
    if (!n || !t || !eid || !ab) {
      setFormError('Name, type, EPG ID, and ad break pattern are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = {
        name: n,
        type: t,
        epgId: eid,
        adBreak: ab,
        status: status.trim() || 'Active',
      }
      if (editingId) {
        await updateLiveChannel(editingId, body)
      } else {
        await createLiveChannel(body)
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

  const onDelete = async (id) => {
    if (!window.confirm('Remove this channel? EPG rows tied to it will be deleted.')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteLiveChannel(id)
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
      title="Live & EPG"
      subtitle="Linear channels, FAST schedules, ad break patterns, and slate management for 24/7 streams."
      actions={
        <button type="button" className="primary-btn" onClick={toggleForm}>
          {showForm ? 'Close form' : 'Create channel'}
        </button>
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
            <h2>{editingId ? 'Edit channel' : 'Create channel'}</h2>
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
                <FieldLabel htmlFor="live-name" hint={H.live.name}>
                  Name
                </FieldLabel>
                <input
                  id="live-name"
                  type="text"
                  value={name}
                  maxLength={STR_MAX}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Channel name"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="live-type" hint={H.live.type}>
                  Type
                </FieldLabel>
                <input
                  id="live-type"
                  type="text"
                  value={type}
                  maxLength={STR_MAX}
                  onChange={(e) => setType(e.target.value)}
                  placeholder="Linear · FAST"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="live-epg" hint={H.live.epgId}>
                  EPG ID
                </FieldLabel>
                <input
                  id="live-epg"
                  type="text"
                  value={epgId}
                  maxLength={STR_MAX}
                  onChange={(e) => setEpgId(e.target.value)}
                  placeholder="epg-news-in"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="live-ad" hint={H.live.adBreak}>
                  Ad breaks
                </FieldLabel>
                <input
                  id="live-ad"
                  type="text"
                  value={adBreak}
                  maxLength={STR_MAX}
                  onChange={(e) => setAdBreak(e.target.value)}
                  placeholder="6 min · 2 slots"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="live-status" hint={H.live.status}>
                  Status
                </FieldLabel>
                <input
                  id="live-status"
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
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create channel'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Channels</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Live channels</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Type</th>
                <th scope="col">EPG ID</th>
                <th scope="col">Ad breaks</th>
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
                  <td colSpan={6}>Channels could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No channels yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.type}</td>
                    <td>{row.epgId}</td>
                    <td>{row.adBreak}</td>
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
