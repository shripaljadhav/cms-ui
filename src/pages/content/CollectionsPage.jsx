import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import {
  addCollectionChannelItem,
  addCollectionItem,
  bulkAddCollectionChannelItems,
  bulkAddCollectionItems,
  createCollection,
  deleteCollection,
  duplicateCollection,
  getCollection,
  listCollections,
  patchCollectionChannelItem,
  patchCollectionContentItem,
  removeCollectionChannelItem,
  removeCollectionItem,
  reorderCollectionChannelItems,
  reorderCollectionItems,
  updateCollection,
} from '../../lib/collectionsApi'
import { listLiveChannels } from '../../lib/distributionApi'
import { PRODUCT_UI } from '../../config/productUi'

const NAME_MAX = 200

function surfaceLabel(surface) {
  const map = {
    home: 'Home',
    search: 'Search',
    genre: 'Genre',
    live: 'Live hub',
    detail: 'Detail page',
    mobile: 'Mobile app',
    web: 'Web app',
  }
  return map[surface] || surface || '—'
}

function railKindLabel(k) {
  const map = { content: 'VOD titles', live_channels: 'Live channels', mixed: 'Mixed (VOD + channels)' }
  return map[k] || k || '—'
}

function allowsVodSlots(railKind) {
  return railKind === 'content' || railKind === 'mixed'
}

function allowsChannelSlots(railKind) {
  return railKind === 'live_channels' || railKind === 'mixed'
}

function formatUpdated(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return String(iso)
  }
}

function parseContentIdList(text) {
  return [
    ...new Set(
      String(text || '')
        .split(/[\s,;]+/)
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  ]
}

function parseAppMetadataJson(text) {
  const t = String(text ?? '').trim()
  if (!t) return {}
  const o = JSON.parse(t)
  if (o === null || typeof o !== 'object' || Array.isArray(o)) throw new Error('App metadata must be a single object.')
  return o
}

export default function CollectionsPage() {
  const [rows, setRows] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [showCreate, setShowCreate] = useState(false)
  const [createName, setCreateName] = useState('')
  const [createDesc, setCreateDesc] = useState('')
  const [createSurface, setCreateSurface] = useState('home')
  const [createRailKind, setCreateRailKind] = useState('content')
  const [createClientKey, setCreateClientKey] = useState('')
  const [createAppMetadataText, setCreateAppMetadataText] = useState('{}')
  const [createStatus, setCreateStatus] = useState('draft')
  const [createSaving, setCreateSaving] = useState(false)
  const [createError, setCreateError] = useState(null)

  const [panelId, setPanelId] = useState(null)
  const [panelDetail, setPanelDetail] = useState(null)
  const [panelLoading, setPanelLoading] = useState(false)
  const [panelError, setPanelError] = useState(null)
  const [metaName, setMetaName] = useState('')
  const [metaDesc, setMetaDesc] = useState('')
  const [metaSurface, setMetaSurface] = useState('home')
  const [metaRailKind, setMetaRailKind] = useState('content')
  const [metaClientKey, setMetaClientKey] = useState('')
  const [metaAppMetadataText, setMetaAppMetadataText] = useState('{}')
  const [metaStatus, setMetaStatus] = useState('draft')
  const [metaSaving, setMetaSaving] = useState(false)

  const [addContentId, setAddContentId] = useState('')
  const [addPosition, setAddPosition] = useState('0')
  const [addSaving, setAddSaving] = useState(false)
  const [itemRemoving, setItemRemoving] = useState(null)
  const [reorderSaving, setReorderSaving] = useState(false)
  const [duplicatingId, setDuplicatingId] = useState(null)
  const [bulkIdsText, setBulkIdsText] = useState('')
  const [bulkBusy, setBulkBusy] = useState(false)
  const [bulkResult, setBulkResult] = useState(null)

  const [liveChannelCatalog, setLiveChannelCatalog] = useState([])
  const [addChannelId, setAddChannelId] = useState('')
  const [addChannelSaving, setAddChannelSaving] = useState(false)
  const [channelRemoving, setChannelRemoving] = useState(null)
  const [channelReorderSaving, setChannelReorderSaving] = useState(false)
  const [bulkChannelIdsText, setBulkChannelIdsText] = useState('')
  const [bulkChannelBusy, setBulkChannelBusy] = useState(false)
  const [bulkChannelResult, setBulkChannelResult] = useState(null)
  const [vodMetaSavingId, setVodMetaSavingId] = useState(null)
  const [chMetaSavingId, setChMetaSavingId] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const data = await listCollections({ signal })
      if (signal?.aborted) return
      setRows(Array.isArray(data) ? data : [])
    } catch (e) {
      if (e?.name === 'AbortError') return
      setRows([])
      setError(getApiErrorMessage(e))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const refreshPanel = useCallback(async (id) => {
    if (!id) return
    setPanelLoading(true)
    setPanelError(null)
    try {
      const [c, channels] = await Promise.all([getCollection(id), listLiveChannels()])
      setPanelDetail(c)
      setMetaName(c.name ?? '')
      setMetaDesc(c.description ?? '')
      setMetaSurface(c.surface ?? 'home')
      setMetaRailKind(c.railKind ?? 'content')
      setMetaClientKey(c.clientKey ?? '')
      setMetaAppMetadataText(JSON.stringify(c.appMetadata && typeof c.appMetadata === 'object' ? c.appMetadata : {}, null, 2))
      setMetaStatus(c.status ?? 'draft')
      setLiveChannelCatalog(Array.isArray(channels) ? channels : [])
    } catch (e) {
      setPanelDetail(null)
      setPanelError(getApiErrorMessage(e))
    } finally {
      setPanelLoading(false)
    }
  }, [])

  useEffect(() => {
    if (!panelId) {
      setPanelDetail(null)
      setPanelError(null)
      setAddContentId('')
      setBulkIdsText('')
      setBulkResult(null)
      setAddChannelId('')
      setBulkChannelIdsText('')
      setBulkChannelResult(null)
      return
    }
    void refreshPanel(panelId)
  }, [panelId, refreshPanel])

  const kpis = useMemo(() => {
    const total = rows.length
    const live = rows.filter((r) => /live|active/i.test(String(r.status ?? ''))).length
    const itemSlots = rows.reduce((s, r) => {
      const vod = r._count?.items ?? 0
      const ch = r._count?.channelItems ?? 0
      return s + vod + ch
    }, 0)
    return { total, live, itemSlots }
  }, [rows])

  const placedContentIds = useMemo(() => {
    const items = panelDetail?.items
    if (!Array.isArray(items)) return new Set()
    return new Set(items.map((i) => i.contentId).filter(Boolean))
  }, [panelDetail])

  const placedChannelIds = useMemo(() => {
    const items = panelDetail?.channelItems
    if (!Array.isArray(items)) return new Set()
    return new Set(items.map((i) => i.liveChannelId).filter(Boolean))
  }, [panelDetail])

  const addableChannels = useMemo(
    () => liveChannelCatalog.filter((c) => c?.id && !placedChannelIds.has(c.id)),
    [liveChannelCatalog, placedChannelIds],
  )

  const sortedPanelItems = useMemo(() => {
    const items = panelDetail?.items
    if (!Array.isArray(items)) return []
    return [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  }, [panelDetail])

  const sortedChannelItems = useMemo(() => {
    const items = panelDetail?.channelItems
    if (!Array.isArray(items)) return []
    return [...items].sort((a, b) => (a.position ?? 0) - (b.position ?? 0))
  }, [panelDetail])

  const submitCreate = async (e) => {
    e.preventDefault()
    const name = createName.trim()
    if (!name) {
      setCreateError('Name is required.')
      return
    }
    let appMeta = {}
    try {
      appMeta = parseAppMetadataJson(createAppMetadataText)
    } catch (err) {
      setCreateError(err?.message || 'Invalid app metadata format.')
      return
    }
    setCreateSaving(true)
    setCreateError(null)
    try {
      await createCollection({
        name,
        description: createDesc.trim() || null,
        surface: createSurface,
        railKind: createRailKind,
        clientKey: createClientKey.trim() || null,
        appMetadata: appMeta,
        status: createStatus,
      })
      setCreateName('')
      setCreateDesc('')
      setCreateSurface('home')
      setCreateRailKind('content')
      setCreateClientKey('')
      setCreateAppMetadataText('{}')
      setCreateStatus('draft')
      setShowCreate(false)
      await load(undefined)
    } catch (err) {
      setCreateError(getApiErrorMessage(err))
    } finally {
      setCreateSaving(false)
    }
  }

  const submitMeta = async (e) => {
    e.preventDefault()
    if (!panelId) return
    const name = metaName.trim()
    if (!name) {
      setPanelError('Name cannot be empty.')
      return
    }
    let appMeta = {}
    try {
      appMeta = parseAppMetadataJson(metaAppMetadataText)
    } catch (err) {
      setPanelError(err?.message || 'Invalid app metadata format.')
      return
    }
    setMetaSaving(true)
    setPanelError(null)
    try {
      await updateCollection(panelId, {
        name,
        description: metaDesc.trim() || null,
        surface: metaSurface,
        railKind: metaRailKind,
        clientKey: metaClientKey.trim() || null,
        appMetadata: appMeta,
        status: metaStatus,
      })
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setMetaSaving(false)
    }
  }

  const submitAddItem = async (e) => {
    e.preventDefault()
    if (!panelId || !addContentId) return
    const pos = Number.parseInt(addPosition, 10)
    setAddSaving(true)
    setPanelError(null)
    try {
      await addCollectionItem(panelId, {
        contentId: addContentId,
        position: Number.isNaN(pos) ? 0 : pos,
      })
      setAddContentId('')
      setAddPosition('0')
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setAddSaving(false)
    }
  }

  const onRemoveItem = async (itemId) => {
    if (!panelId) return
    setItemRemoving(itemId)
    setPanelError(null)
    try {
      await removeCollectionItem(panelId, itemId)
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setItemRemoving(null)
    }
  }

  const applyReorder = async (nextIds) => {
    if (!panelId) return
    setReorderSaving(true)
    setPanelError(null)
    try {
      await reorderCollectionItems(panelId, nextIds)
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setReorderSaving(false)
    }
  }

  const movePanelItem = async (itemId, dir) => {
    const sorted = sortedPanelItems
    const idx = sorted.findIndex((i) => i.id === itemId)
    if (idx < 0) return
    const j = dir === 'up' ? idx - 1 : idx + 1
    if (j < 0 || j >= sorted.length) return
    const next = [...sorted]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    await applyReorder(next.map((i) => i.id))
  }

  const openEditor = (collectionId) => {
    setPanelId(collectionId)
    window.requestAnimationFrame(() => {
      document.getElementById('collection-editor-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }

  const onDeleteCollection = async (collectionId) => {
    if (!collectionId) return
    const name = rows.find((c) => c.id === collectionId)?.name ?? collectionId
    if (!window.confirm(`Delete rail “${name}” and all slots? This cannot be undone.`)) return
    setDuplicatingId(collectionId)
    setError(null)
    try {
      await deleteCollection(collectionId)
      if (panelId === collectionId) {
        setPanelId(null)
        setPanelDetail(null)
      }
      await load(undefined)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setDuplicatingId(null)
    }
  }

  const onDuplicateCollection = async (collectionId) => {
    setDuplicatingId(collectionId)
    setError(null)
    try {
      const created = await duplicateCollection(collectionId)
      await load(undefined)
      setPanelId(created.id)
      setShowCreate(false)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setDuplicatingId(null)
    }
  }

  const submitBulkIds = async (e) => {
    e.preventDefault()
    if (!panelId) return
    const ids = parseContentIdList(bulkIdsText)
    if (!ids.length) {
      setPanelError('Paste at least one title ID.')
      return
    }
    setBulkBusy(true)
    setPanelError(null)
    setBulkResult(null)
    try {
      const res = await bulkAddCollectionItems(panelId, ids)
      setBulkResult(res)
      setBulkIdsText('')
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setBulkBusy(false)
    }
  }

  const submitAddChannel = async (e) => {
    e.preventDefault()
    if (!panelId || !addChannelId) return
    setAddChannelSaving(true)
    setPanelError(null)
    try {
      await addCollectionChannelItem(panelId, { liveChannelId: addChannelId })
      setAddChannelId('')
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setAddChannelSaving(false)
    }
  }

  const onRemoveChannelItem = async (itemId) => {
    if (!panelId) return
    setChannelRemoving(itemId)
    setPanelError(null)
    try {
      await removeCollectionChannelItem(panelId, itemId)
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setChannelRemoving(null)
    }
  }

  const applyChannelReorder = async (nextIds) => {
    if (!panelId) return
    setChannelReorderSaving(true)
    setPanelError(null)
    try {
      await reorderCollectionChannelItems(panelId, nextIds)
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setChannelReorderSaving(false)
    }
  }

  const moveChannelItem = async (itemId, dir) => {
    const sorted = sortedChannelItems
    const idx = sorted.findIndex((i) => i.id === itemId)
    if (idx < 0) return
    const j = dir === 'up' ? idx - 1 : idx + 1
    if (j < 0 || j >= sorted.length) return
    const next = [...sorted]
    ;[next[idx], next[j]] = [next[j], next[idx]]
    await applyChannelReorder(next.map((i) => i.id))
  }

  const submitBulkChannelIds = async (e) => {
    e.preventDefault()
    if (!panelId) return
    const ids = parseContentIdList(bulkChannelIdsText)
    if (!ids.length) {
      setPanelError('Paste at least one live channel ID.')
      return
    }
    setBulkChannelBusy(true)
    setPanelError(null)
    setBulkChannelResult(null)
    try {
      const res = await bulkAddCollectionChannelItems(panelId, ids)
      setBulkChannelResult(res)
      setBulkChannelIdsText('')
      await load(undefined)
      await refreshPanel(panelId)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setBulkChannelBusy(false)
    }
  }

  const saveVodItemMetadata = async (itemId, jsonText) => {
    if (!panelId) return
    let parsed
    try {
      parsed = parseAppMetadataJson(jsonText)
    } catch (err) {
      setPanelError(err?.message || 'Invalid slot options format.')
      return
    }
    setVodMetaSavingId(itemId)
    setPanelError(null)
    try {
      await patchCollectionContentItem(panelId, itemId, { metadata: parsed })
      await refreshPanel(panelId)
      await load(undefined)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setVodMetaSavingId(null)
    }
  }

  const saveChItemMetadata = async (itemId, jsonText) => {
    if (!panelId) return
    let parsed
    try {
      parsed = parseAppMetadataJson(jsonText)
    } catch (err) {
      setPanelError(err?.message || 'Invalid slot options format.')
      return
    }
    setChMetaSavingId(itemId)
    setPanelError(null)
    try {
      await patchCollectionChannelItem(panelId, itemId, { metadata: parsed })
      await refreshPanel(panelId)
      await load(undefined)
    } catch (err) {
      setPanelError(getApiErrorMessage(err))
    } finally {
      setChMetaSavingId(null)
    }
  }

  return (
    <div className="collections-page">
      {PRODUCT_UI ? null : (
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Content merchandising</p>
              <h2 className="page-title">App rails & collections</h2>
              <p className="page-subtitle">
                Build the rows your web and mobile apps consume: Top 10 VOD, live channel strips, mixed carousels, with
                optional client keys and structured fields for layouts, badges, and copy. Create live channels under Distribution →
                Live & EPG, then place them on a Live channels or Mixed rail here.
              </p>
            </div>

            <div className="page-header-actions">
              <button type="button" className="secondary-btn" onClick={() => void load()}>
                Refresh
              </button>
              <button
                type="button"
                className="primary-btn"
                onClick={() => {
                  setShowCreate((v) => !v)
                  setCreateError(null)
                }}
              >
                {showCreate ? 'Close form' : 'Create collection'}
              </button>
            </div>
          </div>
        </section>
      )}

      {PRODUCT_UI ? (
        <section className="dashboard-card" style={{ marginBottom: '0.75rem' }}>
          <p className="page-subtitle" style={{ margin: 0 }}>
            Operator path: publish titles in the library → define packs in{' '}
            <Link to="/product-catalogue">Product catalogue</Link> → place published VOD and active live channels on
            rails here (<code>surface</code> = app page). Playback checks rights, geo, DRM, and plan entitlements on the
            title — not on this screen alone.
          </p>
        </section>
      ) : null}

      {PRODUCT_UI ? (
        <div className="collections-toolbar">
          <button type="button" className="secondary-btn" onClick={() => void load()}>
            Refresh
          </button>
          <button
            type="button"
            className="primary-btn"
            onClick={() => {
              setShowCreate((v) => !v)
              setCreateError(null)
            }}
          >
            {showCreate ? 'Close' : '+ New rail'}
          </button>
        </div>
      ) : null}

      {error ? (
        <section
          role="alert"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {error}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => void load()}>
            Retry
          </button>
        </section>
      ) : null}

      {showCreate ? (
        <section className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>New collection</h2>
          </div>
          <form onSubmit={submitCreate} className="form-section">
            {createError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {createError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="col-new-name" hint={H.collections.name}>
                  Name
                </FieldLabel>
                <input
                  id="col-new-name"
                  type="text"
                  value={createName}
                  maxLength={NAME_MAX}
                  onChange={(e) => setCreateName(e.target.value)}
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="col-new-surface" hint={H.collections.surface}>
                  Surface
                </FieldLabel>
                <select id="col-new-surface" value={createSurface} onChange={(e) => setCreateSurface(e.target.value)}>
                  <option value="home">Home</option>
                  <option value="search">Search</option>
                  <option value="genre">Genre</option>
                  <option value="live">Live hub</option>
                  <option value="detail">Detail page</option>
                  <option value="mobile">Mobile app</option>
                  <option value="web">Web app</option>
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="col-new-rail-kind" hint={H.collections.railKind}>
                  Rail type
                </FieldLabel>
                <select
                  id="col-new-rail-kind"
                  value={createRailKind}
                  onChange={(e) => setCreateRailKind(e.target.value)}
                >
                  <option value="content">VOD titles (e.g. Top 10)</option>
                  <option value="live_channels">Live channels only</option>
                  <option value="mixed">Mixed VOD + channels</option>
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="col-new-client-key" hint={H.collections.clientKey}>
                  Client key (optional)
                </FieldLabel>
                <input
                  id="col-new-client-key"
                  type="text"
                  value={createClientKey}
                  maxLength={120}
                  placeholder="e.g. home.top10, live.strip"
                  onChange={(e) => setCreateClientKey(e.target.value)}
                  autoComplete="off"
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="col-new-app-meta" hint={H.collections.appMetadata}>
                  App metadata (for client apps)
                </FieldLabel>
                <textarea
                  id="col-new-app-meta"
                  rows={3}
                  value={createAppMetadataText}
                  onChange={(e) => setCreateAppMetadataText(e.target.value)}
                  placeholder='{"displayTitle":"Top 10 in India","layout":"horizontal"}'
                  spellCheck={false}
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="col-new-status" hint={H.collections.status}>
                  Status
                </FieldLabel>
                <select id="col-new-status" value={createStatus} onChange={(e) => setCreateStatus(e.target.value)}>
                  <option value="draft">draft</option>
                  <option value="live">live</option>
                  <option value="active">active</option>
                  <option value="archived">archived</option>
                </select>
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="col-new-desc" hint={H.collections.description}>
                  Description
                </FieldLabel>
                <textarea
                  id="col-new-desc"
                  value={createDesc}
                  rows={2}
                  onChange={(e) => setCreateDesc(e.target.value)}
                  autoComplete="off"
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={createSaving}>
                {createSaving ? 'Creating…' : 'Create collection'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <section className={PRODUCT_UI ? 'collections-stats-bar' : 'kpi-grid'}>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Collections</p>
          <h3 className="card-value">{loading ? '…' : kpis.total}</h3>
          {!PRODUCT_UI ? <p className="card-change">In your catalog</p> : null}
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Live / active</p>
          <h3 className="card-value">{loading ? '…' : kpis.live}</h3>
          {!PRODUCT_UI ? <p className="card-change">Status matches live or active</p> : null}
        </div>
        <div className="dashboard-card kpi-card">
          <p className="card-label">Placed items</p>
          <h3 className="card-value">{loading ? '…' : kpis.itemSlots}</h3>
          {!PRODUCT_UI ? <p className="card-change">Titles placed on rails</p> : null}
        </div>
        {!PRODUCT_UI ? (
          <div className="dashboard-card kpi-card">
            <p className="card-label">Algorithmic rows</p>
            <h3 className="card-value">Rules</h3>
            <p className="card-change">
              <Link to="/personalization/rules">Recommendation rules</Link> complement manual rails
            </p>
          </div>
        ) : null}
      </section>

      <div className="admin-layout">
        <div className="details-main-stack">
          <section className="dashboard-card">
            <div className="section-header">
              <h2>Collection roster</h2>
            </div>

            <div className="table-wrap">
              <table className="dashboard-table">
                <caption className="sr-only">Collections</caption>
                <thead>
                  <tr>
                    <th scope="col">Rail / collection</th>
                    <th scope="col">Surface</th>
                    <th scope="col">Rail type</th>
                    <th scope="col">Slots</th>
                    <th scope="col">Updated</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7}>Loading collections…</td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        No collections yet. Use Create collection to add your first rail.
                      </td>
                    </tr>
                  ) : (
                    rows.map((collection) => (
                      <tr key={collection.id}>
                        <td>
                          <strong>{collection.name}</strong>
                          {collection.clientKey ? (
                            <p className="page-subtitle" style={{ margin: '0.25rem 0 0' }}>
                              <span className="mono-badge">{collection.clientKey}</span>
                            </p>
                          ) : null}
                          {collection.description ? (
                            <p className="page-subtitle" style={{ margin: '0.25rem 0 0' }}>
                              {collection.description}
                            </p>
                          ) : null}
                        </td>
                        <td>{surfaceLabel(collection.surface)}</td>
                        <td>{railKindLabel(collection.railKind)}</td>
                        <td>
                          VOD {collection._count?.items ?? 0} · Ch {collection._count?.channelItems ?? 0}
                        </td>
                        <td>{formatUpdated(collection.updatedAt)}</td>
                        <td>
                          <span
                            className={`status-chip ${String(collection.status ?? '')
                              .toLowerCase()
                              .replace(/\s+/g, '-')}`}
                          >
                            {collection.status}
                          </span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button
                              type="button"
                              className="secondary-btn"
                              onClick={() =>
                                panelId === collection.id ? setPanelId(null) : openEditor(collection.id)
                              }
                            >
                              {panelId === collection.id ? 'Close editor' : 'Edit rail'}
                            </button>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={duplicatingId !== null}
                              onClick={() => void onDuplicateCollection(collection.id)}
                            >
                              {duplicatingId === collection.id ? 'Duplicating…' : 'Duplicate'}
                            </button>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={duplicatingId !== null}
                              style={{ color: '#fca5a5', borderColor: 'rgba(248, 113, 113, 0.35)' }}
                              onClick={() => void onDeleteCollection(collection.id)}
                            >
                              {duplicatingId === collection.id ? '…' : 'Delete'}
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

          {panelId ? (
            <section className="dashboard-card" id="collection-editor-panel" style={{ marginTop: '1.25rem' }}>
              <div className="section-header">
                <h2>Edit rail & lineup</h2>
                <button type="button" className="secondary-btn" onClick={() => setPanelId(null)}>
                  Close
                </button>
              </div>
              {panelLoading ? (
                <p className="page-subtitle">Loading…</p>
              ) : panelError && !panelDetail ? (
                <p className="page-subtitle" style={{ color: '#fecaca' }}>
                  {panelError}
                </p>
              ) : panelDetail ? (
                <>
                  {panelError ? (
                    <p className="page-subtitle" style={{ color: '#fecaca', marginBottom: '0.75rem' }}>
                      {panelError}
                    </p>
                  ) : null}
                  <form onSubmit={submitMeta} className="form-section">
                    <div className="form-grid-2">
                      <div className="form-field">
                        <FieldLabel htmlFor="col-meta-name" hint={H.collections.name}>
                          Name
                        </FieldLabel>
                        <input
                          id="col-meta-name"
                          type="text"
                          value={metaName}
                          maxLength={NAME_MAX}
                          onChange={(e) => setMetaName(e.target.value)}
                          required
                        />
                      </div>
                      <div className="form-field">
                        <FieldLabel htmlFor="col-meta-surface" hint={H.collections.surface}>
                          Surface
                        </FieldLabel>
                        <select
                          id="col-meta-surface"
                          value={metaSurface}
                          onChange={(e) => setMetaSurface(e.target.value)}
                        >
                          <option value="home">Home</option>
                          <option value="search">Search</option>
                          <option value="genre">Genre</option>
                          <option value="live">Live hub</option>
                          <option value="detail">Detail page</option>
                          <option value="mobile">Mobile app</option>
                          <option value="web">Web app</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <FieldLabel htmlFor="col-meta-rail-kind" hint={H.collections.railKind}>
                          Rail type
                        </FieldLabel>
                        <select
                          id="col-meta-rail-kind"
                          value={metaRailKind}
                          onChange={(e) => setMetaRailKind(e.target.value)}
                        >
                          <option value="content">VOD titles</option>
                          <option value="live_channels">Live channels only</option>
                          <option value="mixed">Mixed</option>
                        </select>
                      </div>
                      <div className="form-field">
                        <FieldLabel htmlFor="col-meta-client-key" hint={H.collections.clientKey}>
                          Client key
                        </FieldLabel>
                        <input
                          id="col-meta-client-key"
                          type="text"
                          value={metaClientKey}
                          maxLength={120}
                          onChange={(e) => setMetaClientKey(e.target.value)}
                          placeholder="home.hero"
                          autoComplete="off"
                        />
                      </div>
                      <div className="form-field">
                        <FieldLabel htmlFor="col-meta-status" hint={H.collections.status}>
                          Status
                        </FieldLabel>
                        <select id="col-meta-status" value={metaStatus} onChange={(e) => setMetaStatus(e.target.value)}>
                          <option value="draft">draft</option>
                          <option value="live">live</option>
                          <option value="active">active</option>
                          <option value="archived">archived</option>
                        </select>
                      </div>
                      <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                        <FieldLabel htmlFor="col-meta-desc" hint={H.collections.description}>
                          Description
                        </FieldLabel>
                        <textarea
                          id="col-meta-desc"
                          rows={2}
                          value={metaDesc}
                          onChange={(e) => setMetaDesc(e.target.value)}
                        />
                      </div>
                      <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                        <FieldLabel htmlFor="col-meta-app-meta" hint={H.collections.appMetadata}>
                          App metadata (for client apps)
                        </FieldLabel>
                        <textarea
                          id="col-meta-app-meta"
                          rows={4}
                          value={metaAppMetadataText}
                          onChange={(e) => setMetaAppMetadataText(e.target.value)}
                          spellCheck={false}
                          placeholder='{"displayTitle":"Top 10","subtitle":"This week"}'
                        />
                      </div>
                    </div>
                    <div style={{ marginTop: '0.75rem' }}>
                      <button type="submit" className="primary-btn" disabled={metaSaving}>
                        {metaSaving ? 'Saving…' : 'Save changes'}
                      </button>
                    </div>
                  </form>

                  {allowsVodSlots(panelDetail.railKind || 'content') ? (
                    <>
                      <div className="section-header" style={{ marginTop: '1.5rem' }}>
                        <h3>VOD titles on this rail</h3>
                      </div>
                      <p className="page-subtitle" style={{ marginTop: 0 }}>
                        Order defines carousel order in client apps. Slot metadata is merged per title for badges,
                        subtitles, or A/B keys.
                      </p>
                      <div className="table-wrap">
                        <table className="dashboard-table">
                          <caption className="sr-only">Titles in collection</caption>
                          <thead>
                            <tr>
                              <th scope="col">Order</th>
                              <th scope="col">Title</th>
                              <th scope="col">Title ID</th>
                              <th scope="col">Slot options</th>
                              <th scope="col">Pos</th>
                              <th scope="col"> </th>
                            </tr>
                          </thead>
                          <tbody>
                            {!sortedPanelItems.length ? (
                              <tr>
                                <td colSpan={6}>No titles yet. Add one below.</td>
                              </tr>
                            ) : (
                              sortedPanelItems.map((item, idx) => (
                                <tr key={item.id}>
                                  <td>
                                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        className="secondary-btn"
                                        disabled={reorderSaving || idx === 0}
                                        aria-label="Move up"
                                        onClick={() => void movePanelItem(item.id, 'up')}
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        className="secondary-btn"
                                        disabled={reorderSaving || idx >= sortedPanelItems.length - 1}
                                        aria-label="Move down"
                                        onClick={() => void movePanelItem(item.id, 'down')}
                                      >
                                        ↓
                                      </button>
                                    </div>
                                  </td>
                                  <td>{item.content?.title ?? '—'}</td>
                                  <td>
                                    <span className="mono-badge">{item.contentId}</span>
                                  </td>
                                  <td style={{ maxWidth: '240px', verticalAlign: 'top' }}>
                                    <textarea
                                      id={`vod-slot-${item.id}`}
                                      rows={2}
                                      style={{ width: '100%', fontSize: '12px' }}
                                      defaultValue={JSON.stringify(item.metadata ?? {})}
                                      key={`${item.id}-${JSON.stringify(item.metadata)}`}
                                    />
                                    <button
                                      type="button"
                                      className="secondary-btn"
                                      style={{ marginTop: 6 }}
                                      disabled={vodMetaSavingId === item.id}
                                      onClick={() => {
                                        const el = document.getElementById(`vod-slot-${item.id}`)
                                        void saveVodItemMetadata(item.id, el?.value || '{}')
                                      }}
                                    >
                                      {vodMetaSavingId === item.id ? 'Saving…' : 'Save'}
                                    </button>
                                  </td>
                                  <td>{item.position ?? 0}</td>
                                  <td>
                                    <button
                                      type="button"
                                      className="secondary-btn"
                                      disabled={itemRemoving === item.id || reorderSaving}
                                      onClick={() => void onRemoveItem(item.id)}
                                    >
                                      {itemRemoving === item.id ? 'Removing…' : 'Remove'}
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <form onSubmit={submitAddItem} className="form-section" style={{ marginTop: '1rem' }}>
                        <div className="form-grid-2">
                          <div className="form-field">
                            <CatalogTitlePicker
                              id="col-add-title"
                              required
                              value={addContentId}
                              onChange={setAddContentId}
                              excludeIds={placedContentIds}
                              hint={H.collections.addTitle}
                              label="Add title"
                              placeholder="Search published titles…"
                            />
                          </div>
                          <div className="form-field">
                            <FieldLabel htmlFor="col-add-pos" hint={H.collections.position}>
                              Position
                            </FieldLabel>
                            <input
                              id="col-add-pos"
                              type="number"
                              min={0}
                              step={1}
                              value={addPosition}
                              onChange={(e) => setAddPosition(e.target.value)}
                            />
                          </div>
                        </div>
                        <div style={{ marginTop: '0.75rem' }}>
                          <button type="submit" className="secondary-btn" disabled={addSaving || !addContentId}>
                            {addSaving ? 'Adding…' : 'Add to rail'}
                          </button>
                        </div>
                      </form>

                      <div className="section-header" style={{ marginTop: '1.5rem' }}>
                        <h3>Bulk add VOD by title ID</h3>
                      </div>
                      <p className="page-subtitle" style={{ marginTop: 0 }}>
                        Paste catalog IDs separated by commas, spaces, or new lines. Duplicates and titles already on
                        this rail are skipped.
                      </p>
                      {bulkResult ? (
                        <div
                          className="dashboard-card"
                          style={{
                            marginBottom: '0.75rem',
                            padding: '0.75rem 1rem',
                            background: 'rgba(34, 197, 94, 0.08)',
                            borderColor: 'rgba(34, 197, 94, 0.25)',
                          }}
                        >
                          <p className="page-subtitle" style={{ margin: 0 }}>
                            Added <strong>{bulkResult.added}</strong>, skipped (already on rail){' '}
                            <strong>{bulkResult.skipped}</strong>.
                            {bulkResult.errors?.length ? (
                              <>
                                {' '}
                                <strong>{bulkResult.errors.length}</strong> ID(s) not found.
                              </>
                            ) : null}
                          </p>
                          {bulkResult.errors?.length ? (
                            <ul className="simple-list" style={{ margin: '0.5rem 0 0' }}>
                              {bulkResult.errors.slice(0, 15).map((er) => (
                                <li key={er.contentId}>
                                  <span className="mono-badge">{er.contentId}</span> — {er.message}
                                </li>
                              ))}
                              {bulkResult.errors.length > 15 ? (
                                <li>…and {bulkResult.errors.length - 15} more</li>
                              ) : null}
                            </ul>
                          ) : null}
                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ marginTop: '0.5rem' }}
                            onClick={() => setBulkResult(null)}
                          >
                            Dismiss summary
                          </button>
                        </div>
                      ) : null}
                      <form onSubmit={submitBulkIds} className="form-section">
                        <div className="form-field">
                          <FieldLabel htmlFor="col-bulk-ids" hint={H.collections.contentIds}>
                            Title IDs (one per line)
                          </FieldLabel>
                          <textarea
                            id="col-bulk-ids"
                            rows={4}
                            value={bulkIdsText}
                            onChange={(e) => setBulkIdsText(e.target.value)}
                            placeholder={'CNT-1001\nCNT-1002, CNT-1003'}
                            autoComplete="off"
                          />
                        </div>
                        <div style={{ marginTop: '0.75rem' }}>
                          <button type="submit" className="secondary-btn" disabled={bulkBusy}>
                            {bulkBusy ? 'Adding…' : 'Add all to rail'}
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <p className="page-subtitle" style={{ marginTop: '1.5rem' }}>
                      VOD slots are disabled for this rail (live channels only). Change <strong>Rail type</strong> to
                      Mixed or VOD titles to curate Top 10–style rows.
                    </p>
                  )}

                  {allowsChannelSlots(panelDetail.railKind || 'content') ? (
                    <>
                      <div className="section-header" style={{ marginTop: '1.5rem' }}>
                        <h3>Live channels on this rail</h3>
                      </div>
                      <p className="page-subtitle" style={{ marginTop: 0 }}>
                        Channels are created under <Link to="/distribution/live">Distribution → Live & EPG</Link>. Add
                        many (e.g. 10–20) and set per-slot options for badges or regional copy.
                      </p>
                      <div className="table-wrap">
                        <table className="dashboard-table">
                          <caption className="sr-only">Channels on rail</caption>
                          <thead>
                            <tr>
                              <th scope="col">Order</th>
                              <th scope="col">Channel</th>
                              <th scope="col">EPG ID</th>
                              <th scope="col">Slot options</th>
                              <th scope="col"> </th>
                            </tr>
                          </thead>
                          <tbody>
                            {!sortedChannelItems.length ? (
                              <tr>
                                <td colSpan={5}>No channels on this rail yet.</td>
                              </tr>
                            ) : (
                              sortedChannelItems.map((item, idx) => (
                                <tr key={item.id}>
                                  <td>
                                    <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                                      <button
                                        type="button"
                                        className="secondary-btn"
                                        disabled={channelReorderSaving || idx === 0}
                                        aria-label="Move up"
                                        onClick={() => void moveChannelItem(item.id, 'up')}
                                      >
                                        ↑
                                      </button>
                                      <button
                                        type="button"
                                        className="secondary-btn"
                                        disabled={channelReorderSaving || idx >= sortedChannelItems.length - 1}
                                        aria-label="Move down"
                                        onClick={() => void moveChannelItem(item.id, 'down')}
                                      >
                                        ↓
                                      </button>
                                    </div>
                                  </td>
                                  <td>{item.liveChannel?.name ?? '—'}</td>
                                  <td>
                                    <span className="mono-badge">{item.liveChannel?.epgId ?? item.liveChannelId}</span>
                                  </td>
                                  <td style={{ maxWidth: '240px', verticalAlign: 'top' }}>
                                    <textarea
                                      id={`ch-slot-${item.id}`}
                                      rows={2}
                                      style={{ width: '100%', fontSize: '12px' }}
                                      defaultValue={JSON.stringify(item.metadata ?? {})}
                                      key={`${item.id}-${JSON.stringify(item.metadata)}`}
                                    />
                                    <button
                                      type="button"
                                      className="secondary-btn"
                                      style={{ marginTop: 6 }}
                                      disabled={chMetaSavingId === item.id}
                                      onClick={() => {
                                        const el = document.getElementById(`ch-slot-${item.id}`)
                                        void saveChItemMetadata(item.id, el?.value || '{}')
                                      }}
                                    >
                                      {chMetaSavingId === item.id ? 'Saving…' : 'Save'}
                                    </button>
                                  </td>
                                  <td>
                                    <button
                                      type="button"
                                      className="secondary-btn"
                                      disabled={channelRemoving === item.id || channelReorderSaving}
                                      onClick={() => void onRemoveChannelItem(item.id)}
                                    >
                                      {channelRemoving === item.id ? 'Removing…' : 'Remove'}
                                    </button>
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>

                      <form onSubmit={submitAddChannel} className="form-section" style={{ marginTop: '1rem' }}>
                        <div className="form-field">
                          <FieldLabel htmlFor="col-add-channel" hint={H.collections.addChannel}>
                            Add live channel
                          </FieldLabel>
                          <select
                            id="col-add-channel"
                            value={addChannelId}
                            onChange={(e) => setAddChannelId(e.target.value)}
                            required
                          >
                            <option value="">Select a channel…</option>
                            {addableChannels.map((c) => (
                              <option key={c.id} value={c.id}>
                                {c.name ?? c.id} ({c.epgId})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div style={{ marginTop: '0.75rem' }}>
                          <button type="submit" className="secondary-btn" disabled={addChannelSaving || !addChannelId}>
                            {addChannelSaving ? 'Adding…' : 'Add channel to rail'}
                          </button>
                        </div>
                      </form>

                      <div className="section-header" style={{ marginTop: '1.5rem' }}>
                        <h3>Bulk add channels by ID</h3>
                      </div>
                      <p className="page-subtitle" style={{ marginTop: 0 }}>
                        Paste live channel row IDs (from Distribution → Live & EPG). Invalid IDs are listed without
                        stopping the rest.
                      </p>
                      {bulkChannelResult ? (
                        <div
                          className="dashboard-card"
                          style={{
                            marginBottom: '0.75rem',
                            padding: '0.75rem 1rem',
                            background: 'rgba(34, 197, 94, 0.08)',
                            borderColor: 'rgba(34, 197, 94, 0.25)',
                          }}
                        >
                          <p className="page-subtitle" style={{ margin: 0 }}>
                            Added <strong>{bulkChannelResult.added}</strong>, skipped{' '}
                            <strong>{bulkChannelResult.skipped}</strong>.
                            {bulkChannelResult.errors?.length ? (
                              <>
                                {' '}
                                <strong>{bulkChannelResult.errors.length}</strong> not found.
                              </>
                            ) : null}
                          </p>
                          {bulkChannelResult.errors?.length ? (
                            <ul className="simple-list" style={{ margin: '0.5rem 0 0' }}>
                              {bulkChannelResult.errors.slice(0, 15).map((er) => (
                                <li key={er.liveChannelId}>
                                  <span className="mono-badge">{er.liveChannelId}</span> — {er.message}
                                </li>
                              ))}
                            </ul>
                          ) : null}
                          <button
                            type="button"
                            className="secondary-btn"
                            style={{ marginTop: '0.5rem' }}
                            onClick={() => setBulkChannelResult(null)}
                          >
                            Dismiss summary
                          </button>
                        </div>
                      ) : null}
                      <form onSubmit={submitBulkChannelIds} className="form-section">
                        <div className="form-field">
                          <FieldLabel htmlFor="col-bulk-ch-ids" hint={H.collections.channelIds}>
                            Live channel IDs
                          </FieldLabel>
                          <textarea
                            id="col-bulk-ch-ids"
                            rows={4}
                            value={bulkChannelIdsText}
                            onChange={(e) => setBulkChannelIdsText(e.target.value)}
                            placeholder="Paste cuid IDs from the Live & EPG table"
                            autoComplete="off"
                          />
                        </div>
                        <div style={{ marginTop: '0.75rem' }}>
                          <button type="submit" className="secondary-btn" disabled={bulkChannelBusy}>
                            {bulkChannelBusy ? 'Adding…' : 'Add all channels'}
                          </button>
                        </div>
                      </form>
                    </>
                  ) : (
                    <p className="page-subtitle" style={{ marginTop: '1.5rem' }}>
                      Live channel slots are disabled (VOD-only rail). Change <strong>Rail type</strong> to Live
                      channels or Mixed to build a channel strip for apps.
                    </p>
                  )}
                </>
              ) : null}
            </section>
          ) : null}

        </div>

        <aside className="details-side-panel">
          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Quick actions</h2>
            </div>

            <div className="side-actions">
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!panelDetail?.id || duplicatingId !== null}
                title={panelDetail?.id ? undefined : 'Open Edit rail on a collection first'}
                onClick={() => {
                  if (panelDetail?.id) void onDuplicateCollection(panelDetail.id)
                }}
              >
                {duplicatingId === panelDetail?.id ? 'Duplicating…' : 'Duplicate collection'}
              </button>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!panelDetail?.id || duplicatingId !== null}
                style={{ color: '#fca5a5', borderColor: 'rgba(248, 113, 113, 0.4)' }}
                title={panelDetail?.id ? undefined : 'Open Edit rail on a collection first'}
                onClick={() => {
                  if (panelDetail?.id) void onDeleteCollection(panelDetail.id)
                }}
              >
                {duplicatingId === panelDetail?.id ? 'Working…' : 'Delete rail'}
              </button>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={!panelId}
                title={
                  panelId
                    ? 'Scroll to the open editor to reorder VOD or channel slots'
                    : 'Open Edit rail on a collection first'
                }
                onClick={() =>
                  document.getElementById('collection-editor-panel')?.scrollIntoView({ behavior: 'smooth' })
                }
              >
                Jump to editor
              </button>
              <Link to="/personalization/rules" className="primary-btn full-width" style={{ textAlign: 'center', textDecoration: 'none' }}>
                Recommendation rules
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  )
}
