import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import FieldLabel from '../common/FieldLabel'
import { H } from '../../lib/fieldHints'
import { apiGet } from '../../lib/api'
import { listContent } from '../../lib/contentApi'
import { listLiveChannels } from '../../lib/distributionApi'
import { buildTenantQuery } from '../../lib/tenantQuery'

export default function PackEntitlementModal({ open, onClose, packName, initial, onSave, saving }) {
  const [tab, setTab] = useState('partner')
  const [allInclusive, setAllInclusive] = useState(false)
  const [partnerNames, setPartnerNames] = useState([])
  const [vodContentIds, setVodContentIds] = useState([])
  const [liveChannelIds, setLiveChannelIds] = useState([])
  const [partners, setPartners] = useState([])
  const [content, setContent] = useState([])
  const [channels, setChannels] = useState([])
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (!open) return
    setTab('partner')
    setAllInclusive(Boolean(initial?.allInclusive))
    setPartnerNames(Array.isArray(initial?.partnerNames) ? [...initial.partnerNames] : [])
    setVodContentIds(Array.isArray(initial?.vodContentIds) ? [...initial.vodContentIds] : [])
    setLiveChannelIds(Array.isArray(initial?.liveChannelIds) ? [...initial.liveChannelIds] : [])
    setSearch('')
    const ac = new AbortController()
    ;(async () => {
      try {
        const [p, c, ch] = await Promise.all([
          apiGet(`/api/platform/partners?${buildTenantQuery()}`, { signal: ac.signal }),
          listContent({ signal: ac.signal }),
          listLiveChannels({ signal: ac.signal }),
        ])
        setPartners(Array.isArray(p) ? p : [])
        setContent(Array.isArray(c) ? c : [])
        setChannels(Array.isArray(ch) ? ch : [])
      } catch {
        /* ignore */
      }
    })()
    return () => ac.abort()
  }, [open, initial])

  const partnerOptions = useMemo(() => {
    return partners
      .map((x) => x.name)
      .filter(Boolean)
      .sort((a, b) => a.localeCompare(b))
  }, [partners])

  useEffect(() => {
    if (!open || partnerOptions.length === 0) return
    const valid = new Set(partnerOptions)
    setPartnerNames((prev) => prev.filter((n) => valid.has(n)))
  }, [open, partnerOptions])

  const filteredPartners = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return partnerOptions
    return partnerOptions.filter((n) => n.toLowerCase().includes(q))
  }, [partnerOptions, search])

  const filteredContent = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = content
    if (!q) return list
    return list.filter(
      (x) =>
        String(x.title ?? '').toLowerCase().includes(q) ||
        String(x.id ?? '').toLowerCase().includes(q),
    )
  }, [content, search])

  const filteredChannels = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = channels
    if (!q) return list
    return list.filter(
      (x) =>
        String(x.name ?? '').toLowerCase().includes(q) ||
        String(x.epgId ?? '').toLowerCase().includes(q),
    )
  }, [channels, search])

  const toggle = (list, setList, value) => {
    setList((prev) => (prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value]))
  }

  const selectAllPartners = () => {
    if (partnerNames.length === filteredPartners.length) {
      setPartnerNames([])
    } else {
      setPartnerNames([...filteredPartners])
    }
  }

  if (!open) return null

  return (
    <div className="app-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="pack-ent-title">
      <div className="app-modal-panel">
        <div className="app-modal-header">
          <h2 id="pack-ent-title">Content entitlement — {packName}</h2>
          <div className="app-modal-all-inclusive">
            <FieldLabel hint={H.packEntitlement.allInclusive}>ALL INCLUSIVE</FieldLabel>
            <input
              type="checkbox"
              checked={allInclusive}
              onChange={(e) => setAllInclusive(e.target.checked)}
              aria-label="All inclusive"
            />
          </div>
        </div>
        <div className="app-modal-tabs">
          {['partner', 'vod', 'live'].map((t) => (
            <button
              key={t}
              type="button"
              className={`app-modal-tab ${tab === t ? 'active' : ''}`}
              title={
                t === 'partner'
                  ? H.packEntitlement.partnerTab
                  : t === 'vod'
                    ? H.packEntitlement.vodTab
                    : H.packEntitlement.liveTab
              }
              onClick={() => {
                setTab(t)
                setSearch('')
              }}
            >
              {t === 'partner' ? 'PARTNER' : t === 'vod' ? 'VOD' : 'LIVE CHANNEL'}
            </button>
          ))}
        </div>
        <div className="app-modal-body">
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Total selected —{' '}
            {tab === 'partner'
              ? partnerNames.length
              : tab === 'vod'
                ? vodContentIds.length
                : liveChannelIds.length}
          </p>
          <input
            type="search"
            placeholder="Search…"
            aria-label={H.packEntitlement.search}
            title={H.packEntitlement.search}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: '100%', marginBottom: '0.75rem', height: 36, padding: '0 0.65rem' }}
          />
          {tab === 'partner' ? (
            <div className="app-modal-check-list">
              {partnerOptions.length === 0 ? (
                <p className="page-subtitle" style={{ margin: 0 }}>
                  No partners in this organization yet. Add syndication partners under{' '}
                  <Link to="/platform/partners">Settings → Partners</Link>, then return here to
                  entitle them on this pack.
                </p>
              ) : (
                <>
                  <label className="app-modal-check-row" title={H.packEntitlement.selectAll}>
                    <input
                      type="checkbox"
                      checked={
                        filteredPartners.length > 0 &&
                        partnerNames.length === filteredPartners.length
                      }
                      onChange={selectAllPartners}
                    />
                    <span>Select All</span>
                  </label>
                  {filteredPartners.map((name) => (
                    <label key={name} className="app-modal-check-row" title={H.packEntitlement.partnerTab}>
                      <input
                        type="checkbox"
                        checked={partnerNames.includes(name)}
                        onChange={() => toggle(partnerNames, setPartnerNames, name)}
                      />
                      <span>{name}</span>
                    </label>
                  ))}
                </>
              )}
            </div>
          ) : null}
          {tab === 'vod' ? (
            <div className="app-modal-check-list">
              {filteredContent.length === 0 ? (
                <p className="page-subtitle">No titles in catalog.</p>
              ) : (
                filteredContent.map((row) => (
                  <label key={row.id} className="app-modal-check-row" title={H.packEntitlement.vodTab}>
                    <input
                      type="checkbox"
                      checked={vodContentIds.includes(row.id)}
                      onChange={() => toggle(vodContentIds, setVodContentIds, row.id)}
                    />
                    <span>
                      {row.title} <code style={{ fontSize: 11 }}>{row.id}</code>
                    </span>
                  </label>
                ))
              )}
            </div>
          ) : null}
          {tab === 'live' ? (
            <div className="app-modal-check-list">
              {filteredChannels.length === 0 ? (
                <p className="page-subtitle">No live channels. Add under Live &amp; EPG.</p>
              ) : (
                filteredChannels.map((row) => (
                  <label key={row.id} className="app-modal-check-row" title={H.packEntitlement.liveTab}>
                    <input
                      type="checkbox"
                      checked={liveChannelIds.includes(row.id)}
                      onChange={() => toggle(liveChannelIds, setLiveChannelIds, row.id)}
                    />
                    <span>
                      {row.name} <code style={{ fontSize: 11 }}>{row.epgId ?? row.id}</code>
                    </span>
                  </label>
                ))
              )}
            </div>
          ) : null}
        </div>
        <div className="app-modal-footer">
          <button type="button" className="secondary-btn" onClick={onClose} disabled={saving}>
            Close
          </button>
          <button
            type="button"
            className="primary-btn"
            disabled={saving}
            onClick={() => {
              const validPartners = new Set(partnerOptions)
              onSave({
                allInclusive,
                partnerNames: partnerNames.filter((n) => validPartners.has(n)),
                vodContentIds,
                liveChannelIds,
              })
            }}
          >
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </div>
    </div>
  )
}
