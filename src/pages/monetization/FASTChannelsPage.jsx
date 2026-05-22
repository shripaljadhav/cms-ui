import { useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createFastChannel, deleteFastChannel, updateFastChannel } from '../../lib/monetizationApi'

const STR_MAX = 200

export default function FASTChannelsPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/monetization/fast')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [name, setName] = useState('')
  const [epgSlots, setEpgSlots] = useState('')
  const [fillRate, setFillRate] = useState('')
  const [ssp, setSsp] = useState('')
  const [status, setStatus] = useState('Active')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setName('')
    setEpgSlots('')
    setFillRate('')
    setSsp('')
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
    setEpgSlots(row.epgSlots ?? '')
    setFillRate(row.fillRate ?? '')
    setSsp(row.ssp ?? '')
    setStatus(row.status ?? 'Active')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const n = name.trim()
    const epg = epgSlots.trim()
    const fr = fillRate.trim()
    const s = ssp.trim()
    if (!n || !epg || !fr || !s) {
      setFormError('Channel name, EPG schedule, fill rate, and SSP are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = {
        name: n,
        epgSlots: epg,
        fillRate: fr,
        ssp: s,
        status: status.trim() || 'Active',
      }
      if (editingId) {
        await updateFastChannel(editingId, body)
      } else {
        await createFastChannel(body)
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
    if (!window.confirm('Remove this FAST channel?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteFastChannel(id)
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
      title="FAST channels"
      subtitle="Virtual channels, loop scheduling, ad fill targets, and SSP connections for free ad-supported TV."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="primary-btn" onClick={toggleForm}>
            {showForm ? 'Close form' : 'New FAST channel'}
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
            <h2>{editingId ? 'Edit FAST channel' : 'Add FAST channel'}</h2>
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
            Channel names must be unique for your organization.
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="fast-name" hint={H.fast.channel}>Channel</FieldLabel>
                <input
                  id="fast-name"
                  type="text"
                  value={name}
                  maxLength={STR_MAX}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="News 24×7"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="fast-epg" hint={H.fast.epg}>EPG / schedule</FieldLabel>
                <input
                  id="fast-epg"
                  type="text"
                  value={epgSlots}
                  maxLength={STR_MAX}
                  onChange={(e) => setEpgSlots(e.target.value)}
                  placeholder="Loop · 6h blocks"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="fast-fill" hint={H.fast.fillRate}>Fill rate</FieldLabel>
                <input
                  id="fast-fill"
                  type="text"
                  value={fillRate}
                  maxLength={STR_MAX}
                  onChange={(e) => setFillRate(e.target.value)}
                  placeholder="85% target"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="fast-ssp" hint={H.fast.ssp}>SSP</FieldLabel>
                <input
                  id="fast-ssp"
                  type="text"
                  value={ssp}
                  maxLength={STR_MAX}
                  onChange={(e) => setSsp(e.target.value)}
                  placeholder="Partner A"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="fast-status" hint={H.fast.status}>Status</FieldLabel>
                <input
                  id="fast-status"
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
          <h2>Performance</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">FAST channels</caption>
            <thead>
              <tr>
                <th scope="col">Channel</th>
                <th scope="col">EPG</th>
                <th scope="col">Fill rate</th>
                <th scope="col">SSP</th>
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
                  <td colSpan={6}>FAST channels could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No FAST channels yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.epgSlots}</td>
                    <td>{row.fillRate}</td>
                    <td>{row.ssp}</td>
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
