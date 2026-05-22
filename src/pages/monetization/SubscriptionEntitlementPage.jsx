import { useCallback, useEffect, useMemo, useState } from 'react'
import { useLocation } from 'react-router-dom'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'
import SelectWithCustom from '../../components/monetization/SelectWithCustom'
import { apiGet, getApiErrorMessage } from '../../lib/api'
import {
  CUSTOM_OPTION,
  ENTITLEMENT_ACCESS_OPTIONS,
  ENTITLEMENT_DEVICE_OPTIONS,
  PAYMENT_RAIL_STATUS_OPTIONS,
  PAYMENT_RAIL_TITLE_OPTIONS,
  PLAN_ACCESS_OPTIONS,
  PLAN_DEVICE_OPTIONS,
  PLAN_PRICE_PRESETS,
  PLAN_QUALITY_OPTIONS,
  PLAN_STATUS_OPTIONS,
  REGION_OPTIONS,
  suggestDeviceRuleFromPlan,
} from '../../lib/monetizationFormOptions'
import {
  createEntitlementRule,
  createPaymentRail,
  createPlan,
  deleteEntitlementRule,
  deletePaymentRail,
  deletePlan,
  downloadJsonFile,
  fetchBillingSummaryExport,
  updateEntitlementRule,
  updatePaymentRail,
  updatePlan,
} from '../../lib/monetizationApi'
import { buildTenantQuery } from '../../lib/tenantQuery'
import { PRODUCT_UI } from '../../config/productUi'

const STR_MAX = 160

function planStatusClass(status) {
  const s = String(status ?? '').toLowerCase()
  if (s === 'active') return 'active'
  if (s === 'scheduled') return 'review'
  return 'neutral'
}

export default function SubscriptionEntitlementPage() {
  const location = useLocation()
  const [plans, setPlans] = useState([])
  const [entitlementRules, setEntitlementRules] = useState([])
  const [paymentRails, setPaymentRails] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const [showPlanForm, setShowPlanForm] = useState(false)
  const [editingPlanId, setEditingPlanId] = useState(null)
  const [planName, setPlanName] = useState('')
  const [planPrice, setPlanPrice] = useState('')
  const [planQuality, setPlanQuality] = useState('')
  const [planDevices, setPlanDevices] = useState('')
  const [planAccess, setPlanAccess] = useState('')
  const [planStatus, setPlanStatus] = useState('Active')
  const [planFeatured, setPlanFeatured] = useState(false)
  const [planSaving, setPlanSaving] = useState(false)
  const [planDeletingId, setPlanDeletingId] = useState(null)
  const [planFormError, setPlanFormError] = useState(null)

  const [showEntForm, setShowEntForm] = useState(false)
  const [editingEntId, setEditingEntId] = useState(null)
  const [entPlan, setEntPlan] = useState('')
  const [entRegions, setEntRegions] = useState('')
  const [entDevices, setEntDevices] = useState('')
  const [entAccess, setEntAccess] = useState('')
  const [entSaving, setEntSaving] = useState(false)
  const [entDeletingId, setEntDeletingId] = useState(null)
  const [entFormError, setEntFormError] = useState(null)

  const [showRailForm, setShowRailForm] = useState(false)
  const [editingRailId, setEditingRailId] = useState(null)
  const [railTitle, setRailTitle] = useState('')
  const [railDescription, setRailDescription] = useState('')
  const [railStatus, setRailStatus] = useState('Active')
  const [railSaving, setRailSaving] = useState(false)
  const [railDeletingId, setRailDeletingId] = useState(null)
  const [railFormError, setRailFormError] = useState(null)
  const [exportBusy, setExportBusy] = useState(false)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    const qs = buildTenantQuery()
    const base = '/api/monetization'
    try {
      const results = await Promise.allSettled([
        apiGet(`${base}/plans?${qs}`, { signal }),
        apiGet(`${base}/entitlements?${qs}`, { signal }),
        apiGet(`${base}/payment-rails?${qs}`, { signal }),
      ])
      const [p, e, r] = results
      const aborted =
        signal?.aborted ||
        (p.status === 'rejected' && p.reason?.name === 'AbortError') ||
        (e.status === 'rejected' && e.reason?.name === 'AbortError') ||
        (r.status === 'rejected' && r.reason?.name === 'AbortError')
      if (aborted) return

      let errMsg = null
      if (p.status === 'fulfilled') {
        setPlans(Array.isArray(p.value) ? p.value : [])
      } else {
        setPlans([])
        errMsg = getApiErrorMessage(p.reason)
      }
      if (e.status === 'fulfilled') {
        setEntitlementRules(Array.isArray(e.value) ? e.value : [])
      } else {
        setEntitlementRules([])
        const msg = getApiErrorMessage(e.reason)
        errMsg = errMsg ? `${errMsg}; ${msg}` : msg
      }
      if (r.status === 'fulfilled') {
        setPaymentRails(Array.isArray(r.value) ? r.value : [])
      } else {
        setPaymentRails([])
        const msg = getApiErrorMessage(r.reason)
        errMsg = errMsg ? `${errMsg}; ${msg}` : msg
      }
      setError(errMsg)
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  useEffect(() => {
    if (location.hash !== '#payment-rails') return
    const t = window.setTimeout(() => {
      document.getElementById('payment-rails')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)
    return () => window.clearTimeout(t)
  }, [location.hash])

  const downloadBillingReport = async () => {
    setExportBusy(true)
    setError(null)
    try {
      const data = await fetchBillingSummaryExport()
      downloadJsonFile(data, `billing-summary-${new Date().toISOString().slice(0, 10)}.json`)
    } catch (err) {
      setError(getApiErrorMessage(err))
    } finally {
      setExportBusy(false)
    }
  }

  const clearPlanForm = () => {
    setEditingPlanId(null)
    setPlanName('')
    setPlanPrice('')
    setPlanQuality('')
    setPlanDevices('')
    setPlanAccess('')
    setPlanStatus('Active')
    setPlanFeatured(false)
    setPlanFormError(null)
  }

  const togglePlanForm = () => {
    if (showPlanForm) {
      clearPlanForm()
      setShowPlanForm(false)
    } else {
      clearPlanForm()
      setShowPlanForm(true)
    }
  }

  const startEditPlan = (plan) => {
    setEditingPlanId(plan.id)
    setPlanName(plan.name ?? '')
    setPlanPrice(plan.price ?? '')
    setPlanQuality(plan.quality ?? '')
    setPlanDevices(plan.devices ?? '')
    setPlanAccess(plan.access ?? '')
    setPlanStatus(plan.status ?? 'Active')
    setPlanFeatured(!!plan.featured)
    setPlanFormError(null)
    setShowPlanForm(true)
  }

  const submitPlan = async (e) => {
    e.preventDefault()
    const n = planName.trim()
    const pr = planPrice.trim()
    const q = planQuality.trim()
    const d = planDevices.trim()
    const a = planAccess.trim()
    if (!n || !pr || !q || !d || !a) {
      setPlanFormError('Name, price, quality, devices, and access are required.')
      return
    }
    setPlanSaving(true)
    setPlanFormError(null)
    try {
      const body = {
        name: n,
        price: pr,
        quality: q,
        devices: d,
        access: a,
        status: planStatus.trim() || 'Active',
        featured: planFeatured,
      }
      if (editingPlanId) {
        await updatePlan(editingPlanId, body)
      } else {
        await createPlan(body)
      }
      clearPlanForm()
      setShowPlanForm(false)
      await load(undefined)
    } catch (err) {
      setPlanFormError(getApiErrorMessage(err))
    } finally {
      setPlanSaving(false)
    }
  }

  const onDeletePlan = async (id) => {
    if (!window.confirm('Remove this subscription plan?')) return
    setPlanDeletingId(id)
    setPlanFormError(null)
    try {
      await deletePlan(id)
      if (editingPlanId === id) {
        clearPlanForm()
        setShowPlanForm(false)
      }
      await load(undefined)
    } catch (err) {
      setPlanFormError(getApiErrorMessage(err))
    } finally {
      setPlanDeletingId(null)
    }
  }

  const clearEntForm = () => {
    setEditingEntId(null)
    setEntPlan('')
    setEntRegions('')
    setEntDevices('')
    setEntAccess('')
    setEntFormError(null)
  }

  const toggleEntForm = () => {
    if (showEntForm) {
      clearEntForm()
      setShowEntForm(false)
    } else {
      clearEntForm()
      setShowEntForm(true)
    }
  }

  const startEditEnt = (rule) => {
    setEditingEntId(rule.id)
    setEntPlan(rule.plan ?? '')
    setEntRegions(rule.regions ?? '')
    setEntDevices(rule.devices ?? '')
    setEntAccess(rule.access ?? '')
    setEntFormError(null)
    setShowEntForm(true)
  }

  const onEntPlanChange = (planLabel) => {
    setEntPlan(planLabel)
    if (editingEntId || !planLabel) return
    const catalog = plans.find((p) => p.name === planLabel)
    if (!catalog) return
    const existingForPlan = entitlementRules.filter((r) => r.plan === planLabel)
    setEntDevices(suggestDeviceRuleFromPlan(catalog.devices))
    setEntAccess(
      ENTITLEMENT_ACCESS_OPTIONS.find((a) => a.toLowerCase().includes(catalog.access?.slice(0, 8).toLowerCase() ?? '')) ??
        catalog.access ??
        '',
    )
    const usedRegions = new Set(existingForPlan.map((r) => r.regions))
    const nextRegion = REGION_OPTIONS.find((reg) => !usedRegions.has(reg)) ?? 'India'
    setEntRegions(nextRegion)
  }

  const openEntFormForPlan = (planName) => {
    clearEntForm()
    setShowEntForm(true)
    setEntFormError(null)
    onEntPlanChange(planName)
    window.setTimeout(() => {
      document.getElementById('entitlement-rule-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 50)
  }

  const planNameSet = useMemo(() => new Set(plans.map((p) => p.name)), [plans])

  const rulesByPlan = useMemo(() => {
    const map = new Map()
    for (const rule of entitlementRules) {
      const list = map.get(rule.plan) ?? []
      list.push(rule)
      map.set(rule.plan, list)
    }
    return map
  }, [entitlementRules])

  const groupedEntitlementRows = useMemo(() => {
    const planOrder = [...plans.map((p) => p.name), ...[...rulesByPlan.keys()].filter((n) => !planNameSet.has(n))]
    const seen = new Set()
    const groups = []
    for (const plan of planOrder) {
      if (seen.has(plan) || !rulesByPlan.has(plan)) continue
      seen.add(plan)
      groups.push({ plan, rules: rulesByPlan.get(plan) })
    }
    for (const [plan, rules] of rulesByPlan) {
      if (!seen.has(plan)) groups.push({ plan, rules })
    }
    return groups
  }, [plans, rulesByPlan, planNameSet])

  const applyPlanTemplate = (key) => {
    const templates = {
      basic: {
        name: 'Basic',
        price: '₹99/mo',
        quality: 'HD',
        devices: '1 device',
        access: 'SVOD starter catalog',
        status: 'Active',
        featured: false,
      },
      standard: {
        name: 'Standard',
        price: '₹199/mo',
        quality: 'Full HD',
        devices: '2 devices',
        access: 'Full premium library',
        status: 'Active',
        featured: false,
      },
      premium: {
        name: 'Premium',
        price: '₹299/mo',
        quality: '4K + HDR',
        devices: '4 devices',
        access: 'Premium, drama, downloads',
        status: 'Active',
        featured: true,
      },
      event: {
        name: 'Event Pass',
        price: '₹149/event',
        quality: 'Full HD',
        devices: '1 device',
        access: 'Live event / TVOD ticket',
        status: 'Scheduled',
        featured: false,
      },
    }
    const t = templates[key]
    if (!t) return
    setPlanName(t.name)
    setPlanPrice(t.price)
    setPlanQuality(t.quality)
    setPlanDevices(t.devices)
    setPlanAccess(t.access)
    setPlanStatus(t.status)
    setPlanFeatured(t.featured)
  }

  const submitEnt = async (e) => {
    e.preventDefault()
    const pl = entPlan.trim()
    const reg = entRegions.trim()
    const dev = entDevices.trim()
    const acc = entAccess.trim()
    if (!pl || !reg || !dev || !acc) {
      setEntFormError('Plan label, regions, device rule, and access scope are required.')
      return
    }
    const duplicate = entitlementRules.some(
      (r) => r.plan === pl && r.regions === reg && (!editingEntId || r.id !== editingEntId),
    )
    if (duplicate) {
      setEntFormError(`A rule for "${pl}" in region "${reg}" already exists. Use a different region or edit the existing row.`)
      return
    }
    setEntSaving(true)
    setEntFormError(null)
    try {
      const body = { plan: pl, regions: reg, devices: dev, access: acc }
      if (editingEntId) {
        await updateEntitlementRule(editingEntId, body)
      } else {
        await createEntitlementRule(body)
      }
      clearEntForm()
      setShowEntForm(false)
      await load(undefined)
    } catch (err) {
      setEntFormError(getApiErrorMessage(err))
    } finally {
      setEntSaving(false)
    }
  }

  const onDeleteEnt = async (id) => {
    if (!window.confirm('Remove this entitlement rule?')) return
    setEntDeletingId(id)
    setEntFormError(null)
    try {
      await deleteEntitlementRule(id)
      if (editingEntId === id) {
        clearEntForm()
        setShowEntForm(false)
      }
      await load(undefined)
    } catch (err) {
      setEntFormError(getApiErrorMessage(err))
    } finally {
      setEntDeletingId(null)
    }
  }

  const clearRailForm = () => {
    setEditingRailId(null)
    setRailTitle('')
    setRailDescription('')
    setRailStatus('Active')
    setRailFormError(null)
  }

  const toggleRailForm = () => {
    if (showRailForm) {
      clearRailForm()
      setShowRailForm(false)
    } else {
      clearRailForm()
      setShowRailForm(true)
    }
  }

  const startEditRail = (rail) => {
    setEditingRailId(rail.id)
    setRailTitle(rail.title ?? '')
    setRailDescription(rail.description ?? '')
    setRailStatus(rail.status ?? 'Active')
    setRailFormError(null)
    setShowRailForm(true)
  }

  const submitRail = async (e) => {
    e.preventDefault()
    const t = railTitle.trim()
    const d = railDescription.trim()
    if (!t || !d) {
      setRailFormError('Title and description are required.')
      return
    }
    setRailSaving(true)
    setRailFormError(null)
    try {
      const body = { title: t, description: d, status: railStatus.trim() || 'Active' }
      if (editingRailId) {
        await updatePaymentRail(editingRailId, body)
      } else {
        await createPaymentRail(body)
      }
      clearRailForm()
      setShowRailForm(false)
      await load(undefined)
    } catch (err) {
      setRailFormError(getApiErrorMessage(err))
    } finally {
      setRailSaving(false)
    }
  }

  const onDeleteRail = async (id) => {
    if (!window.confirm('Remove this payment rail?')) return
    setRailDeletingId(id)
    setRailFormError(null)
    try {
      await deletePaymentRail(id)
      if (editingRailId === id) {
        clearRailForm()
        setShowRailForm(false)
      }
      await load(undefined)
    } catch (err) {
      setRailFormError(getApiErrorMessage(err))
    } finally {
      setRailDeletingId(null)
    }
  }

  return (
    <div className={`subscription-page ${PRODUCT_UI ? 'subscription-page--studio' : ''}`}>
      {PRODUCT_UI ? (
        <div className="subs-toolbar">
          <p className="subs-toolbar-meta">
            {loading ? 'Loading…' : `${plans.length} plans · ${entitlementRules.length} rules · ${paymentRails.length} rails`}
          </p>
          <div className="subs-toolbar-actions">
            <button type="button" className="secondary-btn" disabled={exportBusy} onClick={() => void downloadBillingReport()}>
              {exportBusy ? 'Exporting…' : 'Export billing'}
            </button>
            <button type="button" className="primary-btn" onClick={togglePlanForm}>
              {showPlanForm ? 'Close' : '+ New plan'}
            </button>
          </div>
        </div>
      ) : (
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Monetization engine</p>
              <h2 className="page-title">Subscriptions</h2>
              <p className="page-subtitle">
                Configure SVOD, TVOD, billing rails, device limits, region rules, and entitlement behavior
                for premium and ad-supported tiers.
              </p>
            </div>
            <div className="page-header-actions">
              <button type="button" className="secondary-btn" disabled={exportBusy} onClick={() => void downloadBillingReport()}>
                {exportBusy ? 'Exporting…' : 'Download billing report'}
              </button>
              <button type="button" className="primary-btn" onClick={togglePlanForm}>
                {showPlanForm ? 'Close plan form' : 'Create plan'}
              </button>
            </div>
          </div>
        </section>
      )}

      <FetchErrorBanner message={error} onRetry={() => load(undefined)} />

      {planFormError && !showPlanForm ? (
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
            {planFormError}
          </p>
        </div>
      ) : null}

      {entFormError && !showEntForm ? (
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
            {entFormError}
          </p>
        </div>
      ) : null}

      {railFormError && !showRailForm ? (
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
            {railFormError}
          </p>
        </div>
      ) : null}

      {showPlanForm ? (
        <section className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingPlanId ? 'Edit plan' : 'New subscription plan'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearPlanForm()
                setShowPlanForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={submitPlan} className="form-section">
            {planFormError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {planFormError}
              </p>
            ) : null}
            {!editingPlanId ? (
              <div className="form-field full-span" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="plan-template" hint={H.subscription.template}>
                  Start from template
                </FieldLabel>
                <select
                  id="plan-template"
                  defaultValue=""
                  onChange={(e) => {
                    if (e.target.value) applyPlanTemplate(e.target.value)
                    e.target.value = ''
                  }}
                >
                  <option value="">Choose a template (optional)…</option>
                  <option value="basic">SVOD Basic</option>
                  <option value="standard">SVOD Standard</option>
                  <option value="premium">SVOD Premium</option>
                  <option value="event">Event / TVOD pass</option>
                </select>
              </div>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="plan-name" hint={H.subscription.planName}>
                  Plan name
                </FieldLabel>
                <input
                  id="plan-name"
                  type="text"
                  value={planName}
                  maxLength={STR_MAX}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="Premium"
                  required
                  disabled={!!editingPlanId}
                  title={editingPlanId ? 'Plan name is fixed after create (entitlement rules link by name)' : undefined}
                />
                {editingPlanId ? (
                  <p className="form-field-hint" style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted)' }}>
                    Name cannot change — entitlement rules match this label.
                  </p>
                ) : null}
              </div>
              <SelectWithCustom
                id="plan-price"
                label="Price"
                value={planPrice}
                onChange={setPlanPrice}
                options={PLAN_PRICE_PRESETS}
                customPlaceholder="e.g. ₹349/quarter"
                required
              />
              <SelectWithCustom
                id="plan-quality"
                label="Streaming quality"
                value={planQuality}
                onChange={setPlanQuality}
                options={PLAN_QUALITY_OPTIONS}
                customPlaceholder="e.g. 1080p max"
                required
              />
              <SelectWithCustom
                id="plan-devices"
                label="Device limit (catalog)"
                hint="Shown on plan card; use entitlement matrix for concurrent streams."
                value={planDevices}
                onChange={setPlanDevices}
                options={PLAN_DEVICE_OPTIONS}
                customPlaceholder="e.g. 3 devices"
                required
              />
              <SelectWithCustom
                id="plan-access"
                label="Catalog access (marketing)"
                hint="What subscribers see on the plan — not enforced until entitlement rule exists."
                value={planAccess}
                onChange={setPlanAccess}
                options={PLAN_ACCESS_OPTIONS}
                customPlaceholder="e.g. Sports + news add-on"
                required
              />
              <div className="form-field">
                <FieldLabel htmlFor="plan-status" hint={H.subscription.planStatus}>
                  Status
                </FieldLabel>
                <select id="plan-status" value={planStatus} onChange={(e) => setPlanStatus(e.target.value)} required>
                  {PLAN_STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <label htmlFor="plan-featured" style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', cursor: 'pointer' }} title={H.subscription.featured}>
                  <input
                    id="plan-featured"
                    type="checkbox"
                    checked={planFeatured}
                    onChange={(e) => setPlanFeatured(e.target.checked)}
                  />
                  Featured plan (hero placement)
                </label>
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={planSaving}>
                {planSaving ? 'Saving…' : editingPlanId ? 'Save plan' : 'Create plan'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {showEntForm ? (
        <section id="entitlement-rule-form" className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingEntId ? 'Edit entitlement rule' : 'New entitlement rule'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearEntForm()
                setShowEntForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={submitEnt} className="form-section">
            {entFormError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {entFormError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="ent-plan" hint={H.subscription.linkedPlan}>
                  Linked catalog plan
                </FieldLabel>
                <select
                  id="ent-plan"
                  value={plans.some((p) => p.name === entPlan) ? entPlan : entPlan ? CUSTOM_OPTION : ''}
                  onChange={(e) => {
                    const v = e.target.value
                    if (v === CUSTOM_OPTION) {
                      setEntPlan(plans.some((p) => p.name === entPlan) ? '' : entPlan)
                    } else {
                      onEntPlanChange(v)
                    }
                  }}
                  required={!entPlan || plans.some((p) => p.name === entPlan)}
                >
                  <option value="">Select plan…</option>
                  {plans.map((p) => {
                    const n = (rulesByPlan.get(p.name) ?? []).length
                    return (
                      <option key={p.id} value={p.name}>
                        {p.name} — {p.price}
                        {n > 0 ? ` (${n} rule${n === 1 ? '' : 's'})` : ''}
                      </option>
                    )
                  })}
                  <option value={CUSTOM_OPTION}>Other label (TVOD / legacy)…</option>
                </select>
                {entPlan && !plans.some((p) => p.name === entPlan) ? (
                  <input
                    type="text"
                    className="select-custom-input"
                    style={{ marginTop: 8 }}
                    value={entPlan}
                    maxLength={STR_MAX}
                    placeholder="e.g. TVOD / Event"
                    onChange={(e) => setEntPlan(e.target.value)}
                    required
                  />
                ) : null}
                {plans.length === 0 ? (
                  <p className="form-field-hint" style={{ margin: '6px 0 0', fontSize: 12, color: 'var(--muted)' }}>
                    Create a plan in the catalog first.
                  </p>
                ) : null}
              </div>
              <SelectWithCustom
                id="ent-regions"
                label="Regions"
                hint="Where this plan may be sold / entitled."
                value={entRegions}
                onChange={setEntRegions}
                options={REGION_OPTIONS}
                customPlaceholder="e.g. IN, AE, SG"
                required
              />
              <SelectWithCustom
                id="ent-devices"
                label="Device rule (enforced)"
                hint="Concurrent streams checked at playback authorization."
                value={entDevices}
                onChange={setEntDevices}
                options={ENTITLEMENT_DEVICE_OPTIONS}
                customPlaceholder="e.g. 3 concurrent streams"
                required
              />
              <SelectWithCustom
                id="ent-access"
                label="Entitlement scope (enforced)"
                hint="What the subscriber can play under this plan."
                value={entAccess}
                onChange={setEntAccess}
                options={ENTITLEMENT_ACCESS_OPTIONS}
                customPlaceholder="e.g. Premium + live sports"
                required
              />
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={entSaving}>
                {entSaving ? 'Saving…' : editingEntId ? 'Save rule' : 'Add rule'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      {showRailForm ? (
        <section className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingRailId ? 'Edit payment rail' : 'New payment rail'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearRailForm()
                setShowRailForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={submitRail} className="form-section">
            {railFormError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {railFormError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <SelectWithCustom
                id="rail-title"
                label="Provider"
                value={railTitle}
                onChange={setRailTitle}
                options={PAYMENT_RAIL_TITLE_OPTIONS}
                customPlaceholder="e.g. Paytm"
                required
              />
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="rail-desc" hint={H.subscription.railDescription}>
                  Description
                </FieldLabel>
                <input
                  id="rail-desc"
                  type="text"
                  value={railDescription}
                  maxLength={STR_MAX}
                  onChange={(e) => setRailDescription(e.target.value)}
                  placeholder="Primary checkout for India subscriptions"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="rail-status" hint={H.subscription.railStatus}>
                  Status
                </FieldLabel>
                <select id="rail-status" value={railStatus} onChange={(e) => setRailStatus(e.target.value)} required>
                  {PAYMENT_RAIL_STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={railSaving}>
                {railSaving ? 'Saving…' : editingRailId ? 'Save rail' : 'Add rail'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="subs-layout">
        <div className="subs-main">
          <section className="dashboard-card subs-section">
            <div className="section-header subs-section-head">
              <h2>Plan catalog</h2>
              {!PRODUCT_UI ? (
                <button type="button" className="secondary-btn" onClick={togglePlanForm}>
                  {showPlanForm ? 'Close form' : 'Create plan'}
                </button>
              ) : null}
            </div>

            {loading ? (
              <p className="page-subtitle subs-empty">Loading plans…</p>
            ) : plans.length === 0 ? (
              <p className="page-subtitle subs-empty">No subscription plans yet. Use + New plan to add one.</p>
            ) : (
              <div className="subs-plan-grid">
                {plans.map((plan) => (
                  <article
                    key={plan.id}
                    className={`subs-plan-card ${plan.featured ? 'subs-plan-card--featured' : ''}`}
                  >
                    <div className="subs-plan-head">
                      <div>
                        <h3 className="subs-plan-name">{plan.name}</h3>
                        {plan.featured ? <span className="subs-plan-tag">Featured</span> : null}
                      </div>
                      <span className={`status-chip ${planStatusClass(plan.status)}`}>{plan.status}</span>
                    </div>
                    <p className="subs-plan-price">{plan.price}</p>
                    <dl className="subs-plan-specs">
                      <div className="subs-plan-spec">
                        <dt>Quality</dt>
                        <dd>{plan.quality}</dd>
                      </div>
                      <div className="subs-plan-spec">
                        <dt>Devices</dt>
                        <dd>{plan.devices}</dd>
                      </div>
                      <div className="subs-plan-spec">
                        <dt>Access</dt>
                        <dd title={plan.access}>{plan.access}</dd>
                      </div>
                    </dl>
                    {(rulesByPlan.get(plan.name) ?? []).length > 0 ? (
                      <div className="subs-plan-entitlements">
                        <p className="subs-plan-entitlements-label">
                          Entitlement rules ({(rulesByPlan.get(plan.name) ?? []).length})
                        </p>
                        <ul className="subs-plan-entitlements-list">
                          {(rulesByPlan.get(plan.name) ?? []).map((r) => (
                            <li key={r.id}>
                              <span className="subs-plan-ent-region">{r.regions}</span>
                              <span className="subs-plan-ent-meta">{r.devices}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    ) : (
                      <p className="subs-plan-no-ent">No entitlement rules yet for this plan.</p>
                    )}
                    <div className="subs-plan-foot row-actions">
                      <button type="button" className="text-action" onClick={() => openEntFormForPlan(plan.name)}>
                        + Add rule
                      </button>
                      <button type="button" className="text-action" onClick={() => startEditPlan(plan)}>
                        Edit plan
                      </button>
                      <button
                        type="button"
                        className="text-action subs-text-danger"
                        disabled={planDeletingId === plan.id}
                        onClick={() => void onDeletePlan(plan.id)}
                      >
                        {planDeletingId === plan.id ? 'Removing…' : 'Remove'}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="dashboard-card subs-section">
            <div className="section-header subs-section-head">
              <h2>Entitlement matrix</h2>
              <button type="button" className={PRODUCT_UI ? 'text-action' : 'secondary-btn'} onClick={toggleEntForm}>
                {showEntForm ? 'Close' : '+ Add rule'}
              </button>
            </div>

            <div className="table-wrap">
              <table className="dashboard-table subs-table">
                <caption className="sr-only">Entitlement rules</caption>
                <thead>
                  <tr>
                    <th scope="col">Plan</th>
                    <th scope="col">Regions</th>
                    <th scope="col">Device rule</th>
                    <th scope="col">Access</th>
                    <th scope="col" className="subs-col-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={5}>Loading…</td>
                    </tr>
                  ) : entitlementRules.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="subs-table-empty">
                        No entitlement rules yet.
                      </td>
                    </tr>
                  ) : (
                    groupedEntitlementRows.flatMap(({ plan, rules }) => [
                      <tr key={`group-${plan}`} className="subs-table-group">
                        <td colSpan={5}>
                          <strong>{plan}</strong>
                          <span className="subs-group-count">
                            {rules.length} rule{rules.length === 1 ? '' : 's'}
                          </span>
                          {planNameSet.has(plan) ? (
                            <span className="subs-link-badge">Linked</span>
                          ) : (
                            <span className="subs-link-badge subs-link-badge--warn">Unlinked</span>
                          )}
                          <button
                            type="button"
                            className="text-action subs-group-add"
                            onClick={() => openEntFormForPlan(plan)}
                          >
                            + Add rule for {plan}
                          </button>
                        </td>
                      </tr>,
                      ...rules.map((rule) => (
                        <tr key={rule.id} className="subs-table-rule-row">
                          <td className="subs-table-plan-indent" aria-label={`Rule for ${plan}`}>
                            ↳
                          </td>
                          <td>{rule.regions}</td>
                          <td>{rule.devices}</td>
                          <td className="subs-cell-truncate" title={rule.access}>
                            {rule.access}
                          </td>
                          <td>
                            <div className="row-actions">
                              <button type="button" className="text-action" onClick={() => startEditEnt(rule)}>
                                Edit
                              </button>
                              <button
                                type="button"
                                className="text-action subs-text-danger"
                                disabled={entDeletingId === rule.id}
                                onClick={() => void onDeleteEnt(rule.id)}
                              >
                                {entDeletingId === rule.id ? 'Removing…' : 'Remove'}
                              </button>
                            </div>
                          </td>
                        </tr>
                      )),
                    ])
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="dashboard-card subs-section" id="payment-rails">
            <div className="section-header subs-section-head">
              <h2>Payment rails</h2>
              <button type="button" className={PRODUCT_UI ? 'text-action' : 'secondary-btn'} onClick={toggleRailForm}>
                {showRailForm ? 'Close' : '+ Add rail'}
              </button>
            </div>

            <div className="table-wrap">
              <table className="dashboard-table subs-table">
                <caption className="sr-only">Payment rails</caption>
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Description</th>
                    <th scope="col">Status</th>
                    <th scope="col" className="subs-col-actions">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={4}>Loading…</td>
                    </tr>
                  ) : paymentRails.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="subs-table-empty">
                        No payment rails yet.
                      </td>
                    </tr>
                  ) : (
                    paymentRails.map((rail) => (
                      <tr key={rail.id}>
                        <td>
                          <strong>{rail.title}</strong>
                        </td>
                        <td className="subs-cell-truncate" title={rail.description}>
                          {rail.description}
                        </td>
                        <td>
                          <span className={`status-chip ${planStatusClass(rail.status)}`}>{rail.status}</span>
                        </td>
                        <td>
                          <div className="row-actions">
                            <button type="button" className="text-action" onClick={() => startEditRail(rail)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="text-action subs-text-danger"
                              disabled={railDeletingId === rail.id}
                              onClick={() => void onDeleteRail(rail.id)}
                            >
                              {railDeletingId === rail.id ? 'Removing…' : 'Remove'}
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
        </div>
      </div>
    </div>
  )
}
