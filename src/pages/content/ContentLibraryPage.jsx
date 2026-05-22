import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import PreviewVideoWithAds from '../../components/content/PreviewVideoWithAds'
import { H } from '../../lib/fieldHints'
import { bulkUpdatePublishingStatus, getContentAssetUrl, listContent } from '../../lib/contentApi'

function formatUpdated(value) {
  if (value == null || value === '') return '—'
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) {
    try {
      return new Date(value).toLocaleString()
    } catch {
      return value
    }
  }
  return String(value)
}

function escapeCsvCell(val) {
  const s = val == null ? '' : String(val)
  if (/[",\n\r]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

const CSV_HEADERS = ['id', 'title', 'type', 'status', 'genre', 'region', 'monetization', 'publishingStatus', 'updatedAt']

const SEGMENT_OPTIONS = ['All', 'Premium', 'UGC', 'Short-form', 'Needs Review', 'Live']

function downloadCatalogCsv(rows) {
  const lines = [
    CSV_HEADERS.join(','),
    ...rows.map((item) =>
      CSV_HEADERS.map((h) =>
        escapeCsvCell(h === 'updatedAt' ? formatUpdated(item.updatedAt) : item[h]),
      ).join(','),
    ),
  ]
  const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  const url = URL.createObjectURL(blob)
  a.href = url
  a.download = `content-catalog-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(url)
}

export default function ContentLibraryPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('All Status')
  const [typeFilter, setTypeFilter] = useState('All Types')
  const [regionFilter, setRegionFilter] = useState('All Regions')
  const [segmentFilter, setSegmentFilter] = useState('All')
  const [selectedIds, setSelectedIds] = useState([])
  const [contentCatalog, setContentCatalog] = useState([])
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [fetchError, setFetchError] = useState(null)
  const [bulkError, setBulkError] = useState(null)
  const [bulkSuccess, setBulkSuccess] = useState(null)
  /** null | 'publish' | 'unpublish' */
  const [bulkOp, setBulkOp] = useState(null)
  /** { id, title, url: string | null, error: string | null, loading: boolean } | null */
  const [videoPreview, setVideoPreview] = useState(null)

  useEffect(() => {
    const t = window.setTimeout(() => setDebouncedSearch(search.trim()), 320)
    return () => window.clearTimeout(t)
  }, [search])

  const load = useCallback(async (signal) => {
    setFetchError(null)
    setLoading(true)
    try {
      const rows = await listContent({
        signal,
        presignThumbnails: true,
        q: debouncedSearch || undefined,
        status: statusFilter,
        type: typeFilter,
        region: regionFilter,
        segment: segmentFilter,
        limit: 500,
      })
      if (signal?.aborted) return
      setContentCatalog(Array.isArray(rows) ? rows : [])
    } catch (err) {
      if (err?.name === 'AbortError') return
      setContentCatalog([])
      setFetchError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [debouncedSearch, regionFilter, segmentFilter, statusFilter, typeFilter])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  useEffect(() => {
    setSelectedIds((ids) => ids.filter((id) => contentCatalog.some((item) => item.id === id)))
  }, [contentCatalog])

  const allVisibleSelected =
    contentCatalog.length > 0 && contentCatalog.every((item) => selectedIds.includes(item.id))

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds((current) => current.filter((id) => !contentCatalog.some((item) => item.id === id)))
      return
    }

    setSelectedIds((current) => Array.from(new Set([...current, ...contentCatalog.map((item) => item.id)])))
  }

  const toggleSelection = (id) => {
    setSelectedIds((current) =>
      current.includes(id) ? current.filter((itemId) => itemId !== id) : [...current, id],
    )
  }

  const runBulkPublish = async () => {
    setBulkError(null)
    setBulkSuccess(null)
    if (selectedIds.length === 0) {
      setBulkError('Select at least one row to publish.')
      return
    }
    setBulkOp('publish')
    try {
      const res = await bulkUpdatePublishingStatus(selectedIds, 'Published')
      const n = typeof res?.updated === 'number' ? res.updated : selectedIds.length
      setBulkSuccess(`Published ${n} title(s).`)
      await load()
    } catch (err) {
      setBulkError(getApiErrorMessage(err))
    } finally {
      setBulkOp(null)
    }
  }

  const runBulkUnpublish = async () => {
    setBulkError(null)
    setBulkSuccess(null)
    if (selectedIds.length === 0) {
      setBulkError('Select at least one row to unpublish.')
      return
    }
    setBulkOp('unpublish')
    try {
      const res = await bulkUpdatePublishingStatus(selectedIds, 'Draft')
      const n = typeof res?.updated === 'number' ? res.updated : selectedIds.length
      setBulkSuccess(`Set ${n} title(s) to Draft publishing status.`)
      await load()
    } catch (err) {
      setBulkError(getApiErrorMessage(err))
    } finally {
      setBulkOp(null)
    }
  }

  const exportFilteredCsv = () => {
    if (contentCatalog.length === 0) return
    downloadCatalogCsv(contentCatalog)
  }

  const noSourcePlaybackMessage = (item) => {
    if (item.sourceFile && String(item.sourceFile).trim()) {
      return 'No video file on file for this title. Add one from the title page, then try again.'
    }
    return 'No video file on file yet. Add one from the title page.'
  }

  const openVideoPreview = async (item) => {
    setVideoPreview({ id: item.id, title: item.title || item.id, url: null, error: null, loading: true })
    if (!item.sourceObjectKey) {
      setVideoPreview((p) =>
        p
          ? {
              ...p,
              loading: false,
              url: null,
              error: noSourcePlaybackMessage(item),
            }
          : null,
      )
      return
    }
    try {
      const res = await getContentAssetUrl(item.id, 'source')
      const url = res?.url
      if (!url) {
        setVideoPreview((p) =>
          p
            ? {
                ...p,
                loading: false,
                url: null,
                error: noSourcePlaybackMessage(item),
              }
            : null,
        )
        return
      }
      setVideoPreview((p) => (p ? { ...p, loading: false, url, error: null } : null))
    } catch (err) {
      setVideoPreview((p) =>
        p ? { ...p, loading: false, url: null, error: getApiErrorMessage(err) || 'Could not load preview URL.' } : null,
      )
    }
  }

  const tablePlaceholder = () => {
    if (loading) return { colSpan: 10, text: 'Loading catalog…' }
    if (fetchError) return { colSpan: 10, text: 'Catalog could not be loaded.' }
    if (contentCatalog.length === 0) {
      return {
        colSpan: 10,
        text: 'No catalog rows match the current filters (or your catalog is empty). Adjust filters or create content.',
      }
    }
    return null
  }

  const placeholder = tablePlaceholder()

  return (
    <div className="content-library-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Content management</p>
            <h2 className="page-title">Content Library</h2>
            <p className="page-subtitle">Your titles and catalog status.</p>
          </div>

          <div className="page-header-actions">
            <button type="button" className="secondary-btn" onClick={() => navigate('/collections')}>
              Import Metadata
            </button>
            <button type="button" className="primary-btn" onClick={() => navigate('/content/create')}>
              Create Content
            </button>
          </div>
        </div>
      </section>

      {fetchError ? (
        <section
          role="alert"
          aria-live="assertive"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {fetchError}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => load(undefined)}>
            Retry
          </button>
        </section>
      ) : null}

      {bulkError ? (
        <section
          role="alert"
          aria-live="polite"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {bulkError}
          </p>
        </section>
      ) : null}

      {bulkSuccess ? (
        <section
          role="status"
          aria-live="polite"
          className="dashboard-card"
          style={{ marginBottom: '1rem', borderColor: 'rgba(52, 211, 153, 0.35)', background: 'rgba(6, 78, 59, 0.2)' }}
        >
          <p className="page-subtitle" style={{ color: '#a7f3d0', margin: 0 }}>
            {bulkSuccess}
          </p>
          <button type="button" className="text-link" style={{ marginTop: '0.5rem' }} onClick={() => setBulkSuccess(null)}>
            Dismiss
          </button>
        </section>
      ) : null}

      <section className="dashboard-card">
        <div className="library-toolbar">
          <div className="library-toolbar-left">
            <div className="library-filter-item">
              <FieldLabel htmlFor="lib-search" hint={H.library.search}>
                Search
              </FieldLabel>
              <input
                id="lib-search"
                className="library-search"
                type="search"
                placeholder="Search by title, ID, creator, genre..."
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="library-filter-item">
              <FieldLabel htmlFor="lib-status" hint={H.library.statusFilter}>
                Status
              </FieldLabel>
              <select
                id="lib-status"
                className="library-select"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
              <option>All Status</option>
              <option>Active</option>
              <option>Processing</option>
              <option>Draft</option>
              <option>Failed</option>
              </select>
            </div>

            <div className="library-filter-item">
              <FieldLabel htmlFor="lib-type" hint={H.library.typeFilter}>
                Type
              </FieldLabel>
              <select
                id="lib-type"
                className="library-select"
                value={typeFilter}
                onChange={(event) => setTypeFilter(event.target.value)}
              >
              <option>All Types</option>
              <option>Premium Series</option>
              <option>Premium Film</option>
              <option>UGC</option>
              <option>Short-form Drama</option>
              <option>Sports Replay</option>
              </select>
            </div>

            <div className="library-filter-item">
              <FieldLabel htmlFor="lib-region" hint={H.library.regionFilter}>
                Region
              </FieldLabel>
              <select
                id="lib-region"
                className="library-select"
                value={regionFilter}
                onChange={(event) => setRegionFilter(event.target.value)}
              >
              <option>All Regions</option>
              <option>Global</option>
              <option>India</option>
              <option>SEA</option>
              </select>
            </div>
          </div>

          <div className="library-toolbar-right">
            <button type="button" className="secondary-btn" onClick={() => navigate('/collections')}>
              Search Rules
            </button>
            <button type="button" className="secondary-btn" onClick={() => navigate('/collections')}>
              Collections
            </button>
          </div>
        </div>

        <div className="library-filters-row">
          {SEGMENT_OPTIONS.map((label) => (
            <button
              key={label}
              type="button"
              className={`filter-chip ${segmentFilter === label ? 'active-chip' : ''}`}
              onClick={() => setSegmentFilter(label)}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="library-bulk-row">
          <div className="bulk-left">
            <span className="bulk-text">{selectedIds.length} selected</span>
            <span className="bulk-text">{fetchError ? '—' : contentCatalog.length} results</span>
          </div>

          <div className="bulk-right">
            <button
              type="button"
              className="secondary-btn"
              disabled={bulkOp !== null || !!fetchError}
              onClick={() => void runBulkPublish()}
            >
              {bulkOp === 'publish' ? 'Publishing…' : 'Bulk Publish'}
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={bulkOp !== null || !!fetchError}
              onClick={() => void runBulkUnpublish()}
            >
              {bulkOp === 'unpublish' ? 'Unpublishing…' : 'Bulk unpublish'}
            </button>
            <button
              type="button"
              className="secondary-btn"
              disabled={!!placeholder || !contentCatalog.length || !!fetchError}
              onClick={exportFilteredCsv}
            >
              Export CSV
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="dashboard-table library-table">
            <caption className="sr-only">Content catalog</caption>
            <thead>
              <tr>
                <th scope="col">
                  <span className="sr-only">Select row</span>
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    disabled={!!placeholder || !contentCatalog.length}
                    aria-label="Select all visible rows"
                  />
                </th>
                <th scope="col">Content</th>
                <th scope="col">Type</th>
                <th scope="col">Status</th>
                <th scope="col">Genre</th>
                <th scope="col">Region</th>
                <th scope="col">Monetization</th>
                <th scope="col">Updated</th>
                <th scope="col">Preview</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>

            <tbody>
              {placeholder ? (
                <tr>
                  <td colSpan={placeholder.colSpan}>{placeholder.text}</td>
                </tr>
              ) : (
                contentCatalog.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <input
                        type="checkbox"
                        checked={selectedIds.includes(item.id)}
                        onChange={() => toggleSelection(item.id)}
                        aria-label={`Select ${item.title || item.id}`}
                      />
                    </td>

                    <td>
                      <button
                        type="button"
                        className="content-link-button"
                        onClick={() => navigate(`/content/${item.id}`)}
                      >
                        <div className="content-cell">
                          <div className="content-thumb">
                            {item.thumbnailPreviewUrl ? (
                              <img src={item.thumbnailPreviewUrl} alt="" className="content-thumb-img" />
                            ) : null}
                          </div>
                          <div>
                            <h4 className="content-title">{item.title}</h4>
                            <p className="content-id">{item.id}</p>
                          </div>
                        </div>
                      </button>
                    </td>

                    <td>{item.type}</td>

                    <td>
                      <span className={`status-chip ${String(item.status ?? '').toLowerCase()}`}>{item.status}</span>
                    </td>

                    <td>{item.genre}</td>
                    <td>{item.region}</td>

                    <td>
                      <span className="mono-badge">{item.monetization}</span>
                    </td>

                    <td>{formatUpdated(item.updatedAt)}</td>

                    <td>
                      <button
                        type="button"
                        className="secondary-btn library-play-btn"
                        title={
                          item.sourceObjectKey
                            ? 'Play uploaded source video'
                            : 'No file in storage yet—click for steps to upload'
                        }
                        onClick={(e) => {
                          e.stopPropagation()
                          void openVideoPreview(item)
                        }}
                      >
                        Play
                      </button>
                    </td>

                    <td>
                      <div className="row-actions">
                        <button type="button" className="text-action" onClick={() => navigate(`/content/${item.id}`)}>
                          View
                        </button>
                        <button type="button" className="text-action" onClick={() => navigate(`/content/${item.id}`)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="text-action"
                          onClick={() =>
                            navigate({
                              pathname: `/content/${item.id}`,
                              hash: '#playback-decision-preview',
                            })
                          }
                          title="Open playback preview on this title"
                        >
                          Playback
                        </button>
                        <button
                          type="button"
                          className="text-action"
                          onClick={() =>
                            navigate(
                              item.hasEpisodes
                                ? `/content/${item.id}/episodes`
                                : `/content/${item.id}/processing`,
                            )
                          }
                        >
                          More
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {videoPreview ? (
        <div
          className="video-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Video preview"
          onClick={() => setVideoPreview(null)}
        >
          <div className="video-preview-dialog" onClick={(e) => e.stopPropagation()}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">{videoPreview.title}</h3>
              <button type="button" className="secondary-btn" onClick={() => setVideoPreview(null)}>
                Close
              </button>
            </div>
            {videoPreview.loading ? (
              <p className="page-subtitle" style={{ margin: '1rem 0' }}>
                Loading preview…
              </p>
            ) : null}
            {videoPreview.error ? (
              <div style={{ margin: '1rem 0' }}>
                <p className="page-subtitle" role="alert" style={{ color: '#f87171', margin: '0 0 0.75rem' }}>
                  {videoPreview.error}
                </p>
                <button
                  type="button"
                  className="primary-btn"
                  onClick={() => {
                    const id = videoPreview.id
                    setVideoPreview(null)
                    navigate(`/content/${id}`)
                  }}
                >
                  Open title to upload video
                </button>
              </div>
            ) : null}
            {videoPreview.url ? (
              <PreviewVideoWithAds contentId={videoPreview.id} sourceUrl={videoPreview.url} />
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
