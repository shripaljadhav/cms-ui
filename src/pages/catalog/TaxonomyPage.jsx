import { useCallback, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function TaxonomyPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/catalog/tags')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [category, setCategory] = useState('general')
  const [curated, setCurated] = useState(false)
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)
  const [deletingId, setDeletingId] = useState(null)
  const [deleteError, setDeleteError] = useState(null)

  const closeModal = () => {
    setOpen(false)
    setFormError(null)
  }

  const onCreate = async (e) => {
    e.preventDefault()
    setFormError(null)
    const n = name.trim()
    if (!n) {
      setFormError('Tag name is required.')
      return
    }
    setSaving(true)
    try {
      const qs = buildTenantQuery()
      await apiPost(`/api/catalog/tags?${qs}`, {
        name: n,
        category: category.trim() || 'general',
        curated,
      })
      setName('')
      setCategory('general')
      setCurated(false)
      closeModal()
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onDelete = useCallback(
    async (id, tagName, usage) => {
      if (usage > 0) {
        const ok = window.confirm(
          `Tag “${tagName}” is referenced on ${usage} title(s). Remove the tag from the catalog anyway?`,
        )
        if (!ok) return
      } else if (!window.confirm(`Delete tag “${tagName}”?`)) {
        return
      }
      setDeleteError(null)
      setDeletingId(id)
      try {
        const qs = buildTenantQuery()
        await apiDelete(`/api/catalog/tags/${encodeURIComponent(id)}?${qs}`)
        retry()
      } catch (err) {
        setDeleteError(getApiErrorMessage(err))
      } finally {
        setDeletingId(null)
      }
    },
    [retry],
  )

  return (
    <FeaturePageShell
      eyebrow="Catalog · metadata"
      title="Taxonomies & tags"
      subtitle="Genres, moods, content descriptors, and franchise tags for search, rails, and compliance surfacing."
      actions={
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          New tag
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {deleteError ? (
        <div
          role="alert"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {deleteError}
          </p>
        </div>
      ) : null}
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Tag catalog</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Tags used across your catalog. Add or remove rows below.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Type</th>
                <th>Usage count</th>
                <th>Curated</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No tags yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.category}</td>
                    <td>{row.usage}</td>
                    <td>{row.curated ? 'Yes' : 'No'}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={deletingId === row.id}
                        onClick={() => onDelete(row.id, row.name, row.usage ?? 0)}
                      >
                        {deletingId === row.id ? 'Removing…' : 'Delete'}
                      </button>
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
          aria-label="New tag"
          onClick={closeModal}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '26rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">New tag</h3>
              <button type="button" className="secondary-btn" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={onCreate} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <FieldLabel className="card-label" htmlFor="tag-name" hint={H.taxonomy.name} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Name
              </FieldLabel>
              <input
                id="tag-name"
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
                placeholder="e.g. thriller"
                autoComplete="off"
              />
              <FieldLabel className="card-label" htmlFor="tag-category" hint={H.taxonomy.category} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Category / type
              </FieldLabel>
              <input
                id="tag-category"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={category}
                onChange={(ev) => setCategory(ev.target.value)}
                placeholder="genre, tier, format…"
              />
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.75rem' }} title={H.taxonomy.curated}>
                <input type="checkbox" checked={curated} onChange={(ev) => setCurated(ev.target.checked)} />
                Curated (editorial)
              </label>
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
                  {saving ? 'Saving…' : 'Create tag'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
