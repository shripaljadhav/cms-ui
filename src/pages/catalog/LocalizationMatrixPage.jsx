import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useFeaturesCatalogKey } from '../../hooks/useFeaturesCatalogKey'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function LocalizationMatrixPage() {
  const { rows, loading, error, retry } = useFeaturesCatalogKey('localeMatrix')
  const [open, setOpen] = useState(false)
  const [contentId, setContentId] = useState('')
  const [locale, setLocale] = useState('ta-IN')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const closeModal = () => {
    setOpen(false)
    setFormError(null)
  }

  const onRequest = async (e) => {
    e.preventDefault()
    setFormError(null)
    const cid = contentId.trim()
    const loc = locale.trim()
    if (!cid || !loc) {
      setFormError('Content and locale are required.')
      return
    }
    setSaving(true)
    try {
      const qs = buildTenantQuery()
      await apiPost(`/api/catalog/locale-variants/request?${qs}`, { contentId: cid, locale: loc })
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
      eyebrow="Catalog · locales"
      title="Localization matrix"
      subtitle="Per-locale coverage for titles, subtitles, and artwork, with clear fallback rules and completion status."
      actions={
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          Request translation
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Locale coverage</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Locale coverage for titles, subtitles, and audio. Request missing work from the form below.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Locale</th>
                <th>Titles</th>
                <th>Subtitles</th>
                <th>Artwork</th>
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
                  <td colSpan={5}>No locale rows yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.locale}>
                    <td>
                      <span className="mono-badge">{row.locale}</span>
                    </td>
                    <td>{row.titles}</td>
                    <td>{row.subtitles}</td>
                    <td>{row.artwork}</td>
                    <td>
                      <span className={`status-chip ${row.status === 'Complete' ? 'active' : 'review'}`}>{row.status}</span>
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
          aria-label="Request translation"
          onClick={closeModal}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '28rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">Request translation</h3>
              <button type="button" className="secondary-btn" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={onRequest} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <div style={{ marginBottom: '0.75rem' }}>
                <CatalogTitlePicker
                  id="loc-content"
                  required
                  value={contentId}
                  onChange={setContentId}
                  hint={H.localization.content}
                  label="Title"
                  placeholder="Search catalog title or ID…"
                />
              </div>
              <FieldLabel className="card-label" htmlFor="loc-locale" hint={H.localization.locale} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Locale (BCP-47)
              </FieldLabel>
              <input
                id="loc-locale"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={locale}
                onChange={(ev) => setLocale(ev.target.value)}
                placeholder="e.g. ta-IN, fr-FR"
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
                <button type="submit" className="primary-btn" disabled={saving || catalogLoading}>
                  {saving ? 'Submitting…' : 'Submit request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
