import { useCallback, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { apiDelete, apiGet, apiPatch, apiPost, getApiErrorMessage } from '../../lib/api'
import { usePlatformTenants } from '../../hooks/usePlatformTenants'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

function formatDate(iso) {
  if (!iso) return '—'
  try {
    return new Date(iso).toLocaleString()
  } catch {
    return '—'
  }
}

function inputStyle() {
  return {
    width: '100%',
    padding: '0.5rem 0.65rem',
    marginBottom: '0.65rem',
    background: 'rgba(15, 23, 42, 0.6)',
    border: '1px solid rgba(148, 163, 184, 0.35)',
    borderRadius: '6px',
    color: '#e2e8f0',
    fontFamily: 'inherit',
    fontSize: '0.9rem',
  }
}

export default function TenantsPage() {
  const { rows, loading, error, retry } = usePlatformTenants()
  const [open, setOpen] = useState(false)
  const [tenantKey, setTenantKey] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const [manageKey, setManageKey] = useState(null)
  const [detail, setDetail] = useState(null)
  const [manageLoading, setManageLoading] = useState(false)
  const [manageError, setManageError] = useState(null)
  const [sectionBusy, setSectionBusy] = useState(false)

  const [editName, setEditName] = useState('')
  const [editDisabled, setEditDisabled] = useState(false)
  const [editPrimaryDomain, setEditPrimaryDomain] = useState('')
  const [editBrandingJson, setEditBrandingJson] = useState('{}')

  const [qAssets, setQAssets] = useState('')
  const [qProc, setQProc] = useState('')
  const [qEvents, setQEvents] = useState('')
  const [qRegions, setQRegions] = useState('')

  const [newHost, setNewHost] = useState('')
  const [newHostPrimary, setNewHostPrimary] = useState(false)
  const [newSecretName, setNewSecretName] = useState('')
  const [newSecretValue, setNewSecretValue] = useState('')

  const closeModal = () => {
    setOpen(false)
    setFormError(null)
  }

  const closeManage = () => {
    setManageKey(null)
    setDetail(null)
    setManageError(null)
  }

  const applyDetail = useCallback((d) => {
    setDetail(d)
    setEditName(d.name ?? '')
    setEditDisabled(!!d.disabled)
    setEditPrimaryDomain(d.primaryDomain ?? '')
    try {
      setEditBrandingJson(JSON.stringify(d.branding && typeof d.branding === 'object' ? d.branding : {}, null, 2))
    } catch {
      setEditBrandingJson('{}')
    }
    const q = d.quota
    setQAssets(q?.maxAssets != null ? String(q.maxAssets) : '')
    setQProc(q?.maxProcessingMinutesMonth != null ? String(q.maxProcessingMinutesMonth) : '')
    setQEvents(q?.maxEventsPerDay != null ? String(q.maxEventsPerDay) : '')
    setQRegions(Array.isArray(q?.allowedRegionCodes) ? q.allowedRegionCodes.join(', ') : '')
  }, [])

  const openManage = async (key) => {
    setManageKey(key)
    setManageLoading(true)
    setManageError(null)
    setNewHost('')
    setNewHostPrimary(false)
    setNewSecretName('')
    setNewSecretValue('')
    try {
      const d = await apiGet(`/api/platform/tenants/${encodeURIComponent(key)}`)
      applyDetail(d)
    } catch (e) {
      setManageError(getApiErrorMessage(e))
      setDetail(null)
    } finally {
      setManageLoading(false)
    }
  }

  const onProvision = async (e) => {
    e.preventDefault()
    setFormError(null)
    const key = tenantKey.trim().toLowerCase()
    const name = displayName.trim()
    if (!key || !name) {
      setFormError('Organization code and display name are required.')
      return
    }
    setSaving(true)
    try {
      await apiPost('/api/platform/tenants', { key, name })
      setTenantKey('')
      setDisplayName('')
      closeModal()
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const saveGeneral = async (e) => {
    e.preventDefault()
    if (!manageKey) return
    let branding
    try {
      branding = JSON.parse(editBrandingJson || '{}')
    } catch {
      setManageError('Branding must be valid structured data.')
      return
    }
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiPatch(`/api/platform/tenants/${encodeURIComponent(manageKey)}`, {
        name: editName.trim(),
        disabled: editDisabled,
        primaryDomain: editPrimaryDomain.trim() || null,
        branding,
      })
      applyDetail(d)
      retry()
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const saveQuota = async (e) => {
    e.preventDefault()
    if (!manageKey) return
    const parseOptInt = (s) => {
      const t = String(s).trim()
      if (t === '') return null
      const n = Number(t)
      if (!Number.isFinite(n) || n < 1) throw new Error('Quota numbers must be positive integers or empty for unlimited.')
      return Math.floor(n)
    }
    try {
      const body = {}
      if (qAssets.trim() !== '') body.maxAssets = parseOptInt(qAssets)
      else body.maxAssets = null
      if (qProc.trim() !== '') body.maxProcessingMinutesMonth = parseOptInt(qProc)
      else body.maxProcessingMinutesMonth = null
      if (qEvents.trim() !== '') body.maxEventsPerDay = parseOptInt(qEvents)
      else body.maxEventsPerDay = null
      body.allowedRegionCodes = qRegions
        .split(',')
        .map((x) => x.trim().toUpperCase())
        .filter(Boolean)
      setSectionBusy(true)
      setManageError(null)
      const d = await apiPatch(`/api/platform/tenants/${encodeURIComponent(manageKey)}/quota`, body)
      applyDetail(d)
    } catch (err) {
      setManageError(err.message?.includes('Quota') ? err.message : getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const addDomain = async (e) => {
    e.preventDefault()
    if (!manageKey || !newHost.trim()) return
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiPost(`/api/platform/tenants/${encodeURIComponent(manageKey)}/domains`, {
        hostname: newHost.trim(),
        isPrimary: newHostPrimary,
      })
      applyDetail(d)
      setNewHost('')
      setNewHostPrimary(false)
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const removeDomain = async (id) => {
    if (!manageKey) return
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiDelete(`/api/platform/tenants/${encodeURIComponent(manageKey)}/domains/${id}`)
      applyDetail(d)
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const makePrimaryDomain = async (id) => {
    if (!manageKey) return
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiPatch(`/api/platform/tenants/${encodeURIComponent(manageKey)}/domains/${id}`, {
        isPrimary: true,
      })
      applyDetail(d)
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const addSecret = async (e) => {
    e.preventDefault()
    if (!manageKey || !newSecretName.trim() || !newSecretValue) return
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiPost(`/api/platform/tenants/${encodeURIComponent(manageKey)}/secrets`, {
        name: newSecretName.trim(),
        value: newSecretValue,
      })
      applyDetail(d)
      setNewSecretName('')
      setNewSecretValue('')
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  const removeSecret = async (id) => {
    if (!manageKey) return
    setSectionBusy(true)
    setManageError(null)
    try {
      const d = await apiDelete(`/api/platform/tenants/${encodeURIComponent(manageKey)}/secrets/${id}`)
      applyDetail(d)
    } catch (err) {
      setManageError(getApiErrorMessage(err))
    } finally {
      setSectionBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Platform"
      title="Organizations & environments"
      subtitle="Separate catalogs, access, limits, domains, and branding for each brand you operate."
      actions={
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          Add organization
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Organizations</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Code</th>
                <th>Status</th>
                <th>Domains / secrets</th>
                <th>Created</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No organizations found.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>
                      <span className="mono-badge">{row.key}</span>
                    </td>
                    <td>
                      {row.disabled ? (
                        <span className="status-chip" style={{ background: 'rgba(248, 113, 113, 0.2)', color: '#fecaca' }}>
                          Disabled
                        </span>
                      ) : (
                        <span className="status-chip">Active</span>
                      )}
                    </td>
                    <td>
                      {row._count ? `${row._count.tenantDomains} / ${row._count.tenantSecrets}` : '—'}
                    </td>
                    <td>{formatDate(row.createdAt)}</td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => openManage(row.key)}>
                        Manage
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
          aria-label="Add organization"
          onClick={closeModal}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '28rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">Add organization</h3>
              <button type="button" className="secondary-btn" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={onProvision} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <FieldLabel className="card-label" htmlFor="provision-tenant-key" hint={H.tenants.orgCode} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Organization code
              </FieldLabel>
              <input
                id="provision-tenant-key"
                style={inputStyle()}
                value={tenantKey}
                onChange={(ev) => setTenantKey(ev.target.value)}
                placeholder="e.g. acme-streaming"
                autoComplete="off"
              />
              <FieldLabel className="card-label" htmlFor="provision-tenant-name" hint={H.tenants.displayName} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Display name
              </FieldLabel>
              <input
                id="provision-tenant-name"
                style={inputStyle()}
                value={displayName}
                onChange={(ev) => setDisplayName(ev.target.value)}
                placeholder="e.g. Acme Streaming"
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
                  {saving ? 'Creating…' : 'Create organization'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {manageKey ? (
        <div
          className="video-preview-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Manage organization"
          onClick={closeManage}
        >
          <div
            className="video-preview-dialog"
            onClick={(ev) => ev.stopPropagation()}
            style={{ maxWidth: '40rem', maxHeight: '90vh', overflow: 'auto' }}
          >
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">Organization: {manageKey}</h3>
              <button type="button" className="secondary-btn" onClick={closeManage}>
                Close
              </button>
            </div>
            {manageLoading ? (
              <p className="page-subtitle">Loading…</p>
            ) : manageError && !detail ? (
              <p className="page-subtitle" role="alert" style={{ color: '#f87171' }}>
                {manageError}
              </p>
            ) : detail ? (
              <div className="page-subtitle" style={{ marginTop: '0.75rem' }}>
                {manageError ? (
                  <p role="alert" style={{ color: '#f87171', marginBottom: '0.75rem' }}>
                    {manageError}
                  </p>
                ) : null}
                <p style={{ opacity: 0.85, marginBottom: '1rem' }}>
                  {detail.disabled ? (
                    <>
                      <strong>Disabled</strong>
                      {detail.disabledAt ? ` since ${formatDate(detail.disabledAt)}` : ''}. Only platform administrators can
                      sign in; integrations are limited to the same group.
                    </>
                  ) : (
                    <>Organization is active.</>
                  )}
                </p>

                <h4 className="section-header" style={{ fontSize: '1rem', marginBottom: '0.5rem' }}>
                  General
                </h4>
                <form onSubmit={saveGeneral}>
                  <FieldLabel className="card-label" hint={H.tenants.displayName}>Display name</FieldLabel>
                  <input style={inputStyle()} value={editName} onChange={(ev) => setEditName(ev.target.value)} />
                  <label className="card-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} title={H.tenants.disabled}>
                    <input type="checkbox" checked={editDisabled} onChange={(ev) => setEditDisabled(ev.target.checked)} />
                    Disabled (revoke non–platform-admin access)
                  </label>
                  <FieldLabel className="card-label" hint={H.tenants.primaryDomain}>Primary domain (optional)</FieldLabel>
                  <input
                    style={inputStyle()}
                    value={editPrimaryDomain}
                    onChange={(ev) => setEditPrimaryDomain(ev.target.value)}
                    placeholder="e.g. watch.example.com"
                  />
                  <FieldLabel className="card-label" hint={H.tenants.brandingJson}>Branding (advanced structured fields)</FieldLabel>
                  <textarea
                    style={{ ...inputStyle(), minHeight: '5rem', fontFamily: 'ui-monospace, monospace' }}
                    value={editBrandingJson}
                    onChange={(ev) => setEditBrandingJson(ev.target.value)}
                  />
                  <button type="submit" className="primary-btn" disabled={sectionBusy} style={{ marginTop: '0.25rem' }}>
                    Save general
                  </button>
                </form>

                <h4 className="section-header" style={{ fontSize: '1rem', margin: '1.25rem 0 0.5rem' }}>
                  Quotas
                </h4>
                <p style={{ opacity: 0.82, fontSize: '0.82rem', marginBottom: '0.65rem' }}>
                  Caps apply when titles are created or updated: library size, allowed regions, outbound notifications per
                  day, and estimated monthly processing time.
                </p>
                <form onSubmit={saveQuota}>
                  <FieldLabel className="card-label" hint={H.tenants.maxAssets}>Max assets (empty = unlimited)</FieldLabel>
                  <input style={inputStyle()} value={qAssets} onChange={(ev) => setQAssets(ev.target.value)} inputMode="numeric" />
                  <FieldLabel className="card-label" hint={H.tenants.maxProcessing}>Max processing minutes / month</FieldLabel>
                  <input style={inputStyle()} value={qProc} onChange={(ev) => setQProc(ev.target.value)} inputMode="numeric" />
                  <FieldLabel className="card-label" hint={H.tenants.maxEvents}>Max events / day</FieldLabel>
                  <input style={inputStyle()} value={qEvents} onChange={(ev) => setQEvents(ev.target.value)} inputMode="numeric" />
                  <FieldLabel className="card-label" hint={H.tenants.allowedRegions}>Allowed region codes (comma-separated, empty = all)</FieldLabel>
                  <input style={inputStyle()} value={qRegions} onChange={(ev) => setQRegions(ev.target.value)} placeholder="IN, US" />
                  <button type="submit" className="primary-btn" disabled={sectionBusy} style={{ marginTop: '0.25rem' }}>
                    Save quotas
                  </button>
                </form>

                <h4 className="section-header" style={{ fontSize: '1rem', margin: '1.25rem 0 0.5rem' }}>
                  Custom domains
                </h4>
                <ul style={{ margin: '0 0 0.75rem', paddingLeft: '1.25rem' }}>
                  {(detail.domains || []).map((d) => (
                    <li key={d.id} style={{ marginBottom: '0.35rem' }}>
                      <code>{d.hostname}</code>
                      {d.isPrimary ? ' · primary' : ''}
                      {d.verified ? ' · verified' : ''}
                      {!d.isPrimary ? (
                        <button type="button" className="secondary-btn" style={{ marginLeft: '0.5rem', padding: '0.15rem 0.4rem' }} onClick={() => makePrimaryDomain(d.id)} disabled={sectionBusy}>
                          Set primary
                        </button>
                      ) : null}
                      <button type="button" className="secondary-btn" style={{ marginLeft: '0.35rem', padding: '0.15rem 0.4rem' }} onClick={() => removeDomain(d.id)} disabled={sectionBusy}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={addDomain}>
                  <input
                    style={inputStyle()}
                    value={newHost}
                    onChange={(ev) => setNewHost(ev.target.value)}
                    placeholder="hostname"
                  />
                  <label className="card-label" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }} title={H.tenants.domainPrimary}>
                    <input type="checkbox" checked={newHostPrimary} onChange={(ev) => setNewHostPrimary(ev.target.checked)} />
                    Primary
                  </label>
                  <button type="submit" className="secondary-btn" disabled={sectionBusy}>
                    Add domain
                  </button>
                </form>

                <h4 className="section-header" style={{ fontSize: '1rem', margin: '1.25rem 0 0.5rem' }}>
                  Secrets (encrypted at rest)
                </h4>
                <p style={{ opacity: 0.8, fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                  Values are never shown again after save. Use env <code>TENANT_SECRETS_ENCRYPTION_KEY</code> in production.
                </p>
                <ul style={{ margin: '0 0 0.75rem', paddingLeft: '1.25rem' }}>
                  {(detail.secrets || []).map((s) => (
                    <li key={s.id}>
                      <code>{s.name}</code>
                      <button type="button" className="secondary-btn" style={{ marginLeft: '0.5rem', padding: '0.15rem 0.4rem' }} onClick={() => removeSecret(s.id)} disabled={sectionBusy}>
                        Remove
                      </button>
                    </li>
                  ))}
                </ul>
                <form onSubmit={addSecret}>
                  <FieldLabel className="card-label" hint={H.tenants.secretName}>Name (e.g. Stripe_webhook_secret)</FieldLabel>
                  <input style={inputStyle()} value={newSecretName} onChange={(ev) => setNewSecretName(ev.target.value)} />
                  <FieldLabel className="card-label" hint={H.tenants.secretValue}>Value</FieldLabel>
                  <input
                    style={inputStyle()}
                    type="password"
                    autoComplete="off"
                    value={newSecretValue}
                    onChange={(ev) => setNewSecretValue(ev.target.value)}
                  />
                  <button type="submit" className="secondary-btn" disabled={sectionBusy}>
                    Save secret
                  </button>
                </form>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
