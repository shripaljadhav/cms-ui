import { useCallback, useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FieldLabel from '../../components/common/FieldLabel'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import {
  PACK_TYPE_OPTIONS,
  createProductPack,
  listProductPacks,
  packTypeLabel,
  publishProductPack,
  unpublishProductPack,
} from '../../lib/productCatalogueApi'

export default function ProductCataloguePage() {
  const navigate = useNavigate()
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [packType, setPackType] = useState('')
  const [status, setStatus] = useState('')
  const [title, setTitle] = useState('')
  const [busyId, setBusyId] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const data = await listProductPacks(
        {
          packType: packType || undefined,
          status: status || undefined,
          title: title || undefined,
        },
        { signal },
      )
      setRows(Array.isArray(data) ? data : [])
    } catch (err) {
      if (err?.name === 'AbortError') return
      setRows([])
      setError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [packType, status, title])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const clearFilters = () => {
    setPackType('')
    setStatus('')
    setTitle('')
  }

  const onCreate = async () => {
    const name = window.prompt('Pack name')
    if (!name?.trim()) return
    try {
      const pack = await createProductPack({
        packType: 'companion_pack',
        name: name.trim(),
        concurrency: 3,
      })
      navigate(`/product-catalogue/${pack.id}`)
    } catch (err) {
      window.alert(getApiErrorMessage(err))
    }
  }

  const togglePublish = async (row) => {
    setBusyId(row.id)
    try {
      if (row.published) {
        await unpublishProductPack(row.id)
      } else {
        await publishProductPack(row.id)
      }
      await load(undefined)
    } catch (err) {
      window.alert(getApiErrorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Monetization"
      title="Product catalogue"
      subtitle="SVOD packs, platform limits, and content entitlements — who can watch before you merchandise rails."
      actions={
        <button type="button" className="primary-btn" onClick={() => void onCreate()}>
          Create product
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      <div className="dashboard-card">
        <div className="library-toolbar">
          <div className="library-toolbar-left">
            <div className="library-filter-item">
              <FieldLabel htmlFor="filter-pack-type" hint={H.productCatalogue.packTypeFilter}>
                Pack type
              </FieldLabel>
              <select
                id="filter-pack-type"
                className="library-select"
                value={packType}
                onChange={(e) => setPackType(e.target.value)}
              >
                {PACK_TYPE_OPTIONS.map((o) => (
                  <option key={o.value || 'all'} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="library-filter-item">
              <FieldLabel htmlFor="filter-status" hint={H.productCatalogue.statusFilter}>
                Pack status
              </FieldLabel>
              <select
                id="filter-status"
                className="library-select"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                <option value="">All</option>
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </select>
            </div>
            <div className="library-filter-item">
              <FieldLabel htmlFor="filter-title" hint={H.productCatalogue.titleFilter}>
                Title
              </FieldLabel>
              <input
                id="filter-title"
                className="library-search"
                type="search"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Search pack name"
              />
            </div>
          </div>
          <div className="library-toolbar-right">
            <button type="button" className="secondary-btn" onClick={clearFilters}>
              Clear filters
            </button>
          </div>
        </div>

        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Product packs</caption>
            <thead>
              <tr>
                <th scope="col">Pack type</th>
                <th scope="col">Pack name</th>
                <th scope="col">Pack details</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No products yet. Use Create product to add a pack.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="mono-badge" title={packTypeLabel(row.packType)}>
                        {String(row.packType ?? 'pack')
                          .slice(0, 2)
                          .toUpperCase()}
                      </span>
                    </td>
                    <td>{row.name}</td>
                    <td>{row.packDetails ?? row.details ?? '—'}</td>
                    <td>
                      <span
                        className={`status-pill ${row.status === 'active' ? 'success' : 'neutral'}`}
                      >
                        {row.status === 'active' ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          type="button"
                          className="secondary-btn"
                          onClick={() => navigate(`/product-catalogue/${row.id}`)}
                        >
                          Modify
                        </button>
                        {row.published ? (
                          <button
                            type="button"
                            className="secondary-btn"
                            disabled={busyId === row.id}
                            onClick={() => void togglePublish(row)}
                          >
                            {busyId === row.id ? '…' : 'Unpublish'}
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="primary-btn"
                            disabled={busyId === row.id}
                            onClick={() => void togglePublish(row)}
                          >
                            {busyId === row.id ? '…' : 'Publish'}
                          </button>
                        )}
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
