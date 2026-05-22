import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FieldLabel from '../../components/common/FieldLabel'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { H } from '../../lib/fieldHints'
import PackEntitlementModal from '../../components/monetization/PackEntitlementModal'
import { getApiErrorMessage } from '../../lib/api'
import {
  DEFAULT_PLATFORMS,
  getProductPack,
  packTypeLabel,
  updateProductPack,
  upsertPackEntitlement,
} from '../../lib/productCatalogueApi'

function toDateInput(iso) {
  if (!iso) return ''
  try {
    return new Date(iso).toISOString().slice(0, 10)
  } catch {
    return ''
  }
}

export default function ProductPackPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const [pack, setPack] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [entModal, setEntModal] = useState(false)
  const [entSaving, setEntSaving] = useState(false)

  const [packType, setPackType] = useState('companion_pack')
  const [name, setName] = useState('')
  const [concurrency, setConcurrency] = useState(1)
  const [platforms, setPlatforms] = useState(DEFAULT_PLATFORMS)
  const [commissionStart, setCommissionStart] = useState('')
  const [commissionEnd, setCommissionEnd] = useState('')

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const row = await getProductPack(id, { signal })
      setPack(row)
      setPackType(row.packType ?? 'companion_pack')
      setName(row.name ?? '')
      setConcurrency(row.concurrency ?? 1)
      setPlatforms(row.platforms ?? DEFAULT_PLATFORMS)
      setCommissionStart(toDateInput(row.commissionStart))
      setCommissionEnd(toDateInput(row.commissionEnd))
    } catch (err) {
      if (err?.name === 'AbortError') return
      setPack(null)
      setError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [id])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  const setPlatform = (key, field, value) => {
    setPlatforms((prev) => ({
      ...prev,
      [key]: { ...prev[key], [field]: value },
    }))
  }

  const onSave = async (e) => {
    e.preventDefault()
    setSaving(true)
    try {
      await updateProductPack(id, {
        packType,
        name: name.trim(),
        concurrency: Number(concurrency),
        platforms,
        ...(commissionStart ? { commissionStart } : {}),
        ...(commissionEnd ? { commissionEnd } : {}),
      })
      await load(undefined)
    } catch (err) {
      window.alert(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onSaveEntitlement = async (body) => {
    setEntSaving(true)
    try {
      await upsertPackEntitlement(id, body)
      setEntModal(false)
      await load(undefined)
    } catch (err) {
      window.alert(getApiErrorMessage(err))
    } finally {
      setEntSaving(false)
    }
  }

  if (loading && !pack) {
    return (
      <FeaturePageShell eyebrow="Monetization" title="Product pack" subtitle="Loading…">
        <p className="page-subtitle">Loading product…</p>
      </FeaturePageShell>
    )
  }

  if (!pack && error) {
    return (
      <FeaturePageShell eyebrow="Monetization" title="Product pack">
        <FetchErrorBanner message={error} onRetry={() => load(undefined)} />
        <p className="page-subtitle">
          <Link to="/product-catalogue">← Product catalogue</Link>
        </p>
      </FeaturePageShell>
    )
  }

  return (
    <FeaturePageShell
      eyebrow="Monetization"
      title={name || 'Product pack'}
      subtitle={`Pack type: ${packTypeLabel(packType)} · Configure platforms and entitlements.`}
      actions={
        <Link to="/product-catalogue" className="secondary-btn" style={{ textDecoration: 'none' }}>
          ← Back to catalogue
        </Link>
      }
    >
      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      <form id="pack-detail-form" onSubmit={onSave} className="dashboard-card form-section">
        <div className="form-grid-2">
          <div className="form-field">
            <FieldLabel hint={H.productPack.packType}>Pack type</FieldLabel>
            <input type="text" readOnly value={packTypeLabel(packType)} />
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.name}>Pack name</FieldLabel>
            <input type="text" value={name} onChange={(e) => setName(e.target.value)} required />
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.concurrency}>Pack concurrency</FieldLabel>
            <input
              type="number"
              min={1}
              value={concurrency}
              onChange={(e) => setConcurrency(e.target.value)}
            />
          </div>
          <div className="form-field full-span">
            <FieldLabel hint={H.productPack.platforms}>Platforms</FieldLabel>
            <div className="pack-platforms">
              {['atv', 'mobile', 'tablet', 'web'].map((key) => (
                <div key={key} className="pack-platform-item">
                  <input
                    type="checkbox"
                    checked={Boolean(platforms[key]?.enabled)}
                    onChange={(e) => setPlatform(key, 'enabled', e.target.checked)}
                  />
                  <span style={{ textTransform: 'capitalize' }}>{key === 'atv' ? 'ATV' : key}</span>
                  <input
                    type="number"
                    min={0}
                    value={platforms[key]?.limit ?? 0}
                    disabled={!platforms[key]?.enabled}
                    onChange={(e) => setPlatform(key, 'limit', Number(e.target.value))}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.commissionStart}>Commission start</FieldLabel>
            <input type="date" value={commissionStart} onChange={(e) => setCommissionStart(e.target.value)} />
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.commissionEnd}>Commission end</FieldLabel>
            <input type="date" value={commissionEnd} onChange={(e) => setCommissionEnd(e.target.value)} />
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.createdBy}>Created by</FieldLabel>
            <input type="text" readOnly value={pack?.createdByLabel ?? '—'} />
          </div>
          <div className="form-field">
            <FieldLabel hint={H.productPack.modifiedBy}>Modified by</FieldLabel>
            <input type="text" readOnly value={pack?.modifiedByLabel ?? '—'} />
          </div>
        </div>

        <button type="button" className="primary-btn" style={{ marginTop: '1rem' }} onClick={() => setEntModal(true)}>
          Add / edit content entitlement
        </button>

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.5rem', marginTop: '1.5rem' }}>
          <button type="button" className="secondary-btn" onClick={() => navigate('/product-catalogue')}>
            Cancel
          </button>
          <button type="submit" className="primary-btn" disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </button>
        </div>
      </form>

      <PackEntitlementModal
        open={entModal}
        onClose={() => setEntModal(false)}
        packName={name}
        initial={pack?.entitlement}
        onSave={onSaveEntitlement}
        saving={entSaving}
      />
    </FeaturePageShell>
  )
}
