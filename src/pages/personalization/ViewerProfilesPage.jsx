import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

const RATING_LOCKS = [
  { value: 'none', label: 'None' },
  { value: 'U', label: 'U' },
  { value: 'UA13', label: 'UA13' },
  { value: 'UA16', label: 'UA16' },
  { value: 'A', label: 'A (adults)' },
]

export default function ViewerProfilesPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/personalization/viewer-profiles')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [ratingsLock, setRatingsLock] = useState('U')
  const [downloads, setDownloads] = useState(false)
  const [concurrency, setConcurrency] = useState('2')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const closeModal = () => {
    setOpen(false)
    setFormError(null)
  }

  const onCreate = async (e) => {
    e.preventDefault()
    setFormError(null)
    const n = name.trim()
    if (!n) {
      setFormError('Profile name is required.')
      return
    }
    const c = parseInt(String(concurrency), 10)
    if (!Number.isFinite(c) || c < 1 || c > 20) {
      setFormError('Concurrency must be between 1 and 20.')
      return
    }
    setSaving(true)
    try {
      const qs = buildTenantQuery()
      await apiPost(`/api/personalization/viewer-profiles?${qs}`, {
        name: n,
        ratingsLock,
        downloads,
        concurrency: c,
        status: 'active',
      })
      setName('')
      setRatingsLock('U')
      setDownloads(false)
      setConcurrency('2')
      closeModal()
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Personalization"
      title="Viewer profiles & locks"
      subtitle="Household profiles, parental controls, download rights, and concurrent stream limits."
      actions={
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          New template
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Templates</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Household profiles, parental controls, and device limits.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Profile</th>
                <th>Ratings lock</th>
                <th>Downloads</th>
                <th>Concurrency</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No viewer profile templates yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.ratingsLock}</td>
                    <td>{row.downloads ? 'Yes' : 'No'}</td>
                    <td>{row.concurrency}</td>
                    <td>
                      <span className="status-chip active">{row.status}</span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {open ? (
        <div
          className="video-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="New viewer profile template"
          onClick={closeModal}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '26rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">New template</h3>
              <button type="button" className="secondary-btn" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={onCreate} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <FieldLabel className="card-label" htmlFor="vp-name" hint={H.viewerProfiles.name} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Name
              </FieldLabel>
              <input
                id="vp-name"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={name}
                onChange={(ev) => setName(ev.target.value)}
                placeholder="e.g. Teens household"
              />
              <FieldLabel className="card-label" htmlFor="vp-lock" hint={H.viewerProfiles.ratingsLock} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Ratings lock
              </FieldLabel>
              <select
                id="vp-lock"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.9)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={ratingsLock}
                onChange={(ev) => setRatingsLock(ev.target.value)}
              >
                {RATING_LOCKS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }} title={H.viewerProfiles.allowDownloads}>
                <input type="checkbox" checked={downloads} onChange={(ev) => setDownloads(ev.target.checked)} />
                Allow downloads
              </label>
              <FieldLabel className="card-label" htmlFor="vp-conc" hint={H.viewerProfiles.concurrency} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Concurrent streams
              </FieldLabel>
              <input
                id="vp-conc"
                type="number"
                min={1}
                max={20}
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={concurrency}
                onChange={(ev) => setConcurrency(ev.target.value)}
              />
              {formError ? (
                <p role="alert" style={{ color: '#f87171', marginBottom: '0.75rem' }}>
                  {formError}
                </p>
              ) : null}
              <div className="page-header-actions" style={{ marginTop: '0.5rem' }}>
                <button type="button" className="secondary-btn" onClick={closeModal} disabled={saving}>
                  Cancel
                </button>
                <button type="submit" className="primary-btn" disabled={saving}>
                  {saving ? 'Creating…' : 'Create template'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
