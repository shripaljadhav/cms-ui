import { useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createCoupon, deleteCoupon, updateCoupon } from '../../lib/monetizationApi'

const CODE_MAX = 64
const STR_MAX = 120

export default function CouponsPromotionsPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/monetization/coupons')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [code, setCode] = useState('')
  const [type, setType] = useState('Percent')
  const [value, setValue] = useState('')
  const [cap, setCap] = useState('')
  const [redeemed, setRedeemed] = useState('0')
  const [expires, setExpires] = useState('')
  const [status, setStatus] = useState('Active')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setCode('')
    setType('Percent')
    setValue('')
    setCap('')
    setRedeemed('0')
    setExpires('')
    setStatus('Active')
    setFormError(null)
  }

  const toggleHeaderForm = () => {
    if (showForm) {
      clearForm()
      setShowForm(false)
    } else {
      clearForm()
      setShowForm(true)
    }
  }

  const startEdit = (row) => {
    setEditingId(row.id)
    setCode(row.code ?? '')
    setType(row.type ?? 'Percent')
    setValue(row.value ?? '')
    setCap(row.cap ?? '')
    setRedeemed(row.redeemed ?? '0')
    setExpires(row.expires ?? '')
    setStatus(row.status ?? 'Active')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const c = (editingId ? code.trim() : code.trim().toUpperCase())
    if (c.length < 2) {
      setFormError('Code must be at least 2 characters.')
      return
    }
    const v = value.trim()
    const cp = cap.trim()
    const ex = expires.trim()
    if (!v || !cp || !ex) {
      setFormError('Value, cap, and expiry are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const payload = {
        code: c,
        type: type.trim(),
        value: v,
        cap: cp,
        redeemed: redeemed.trim() || '0',
        expires: ex,
        status: status.trim() || 'Active',
      }
      if (editingId) {
        await updateCoupon(editingId, payload)
      } else {
        await createCoupon(payload)
      }
      clearForm()
      setShowForm(false)
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  const onDelete = async (id) => {
    if (!window.confirm('Remove this coupon code?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteCoupon(id)
      if (editingId === id) {
        clearForm()
        setShowForm(false)
      }
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setDeletingId(null)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Monetization"
      title="Coupons & promotions"
      subtitle="Discount codes, trial extensions, partner promos, and redemption caps tied to billing."
      actions={
        <button type="button" className="primary-btn" onClick={toggleHeaderForm}>
          {showForm ? 'Close form' : 'Create coupon'}
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      {formError && !showForm ? (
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
            {formError}
          </p>
        </div>
      ) : null}

      {showForm ? (
        <div className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingId ? 'Edit coupon' : 'New coupon'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearForm()
                setShowForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Codes must be unique for your organization. Changing a code may fail if the new code already exists.
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="cp-code" hint={H.coupons.code}>Code</FieldLabel>
                <input
                  id="cp-code"
                  type="text"
                  value={code}
                  maxLength={CODE_MAX}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder="SUMMER26"
                  autoComplete="off"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-type" hint={H.coupons.type}>Type</FieldLabel>
                <input
                  id="cp-type"
                  type="text"
                  value={type}
                  maxLength={STR_MAX}
                  onChange={(e) => setType(e.target.value)}
                  placeholder="Percent"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-value" hint={H.coupons.value}>Value</FieldLabel>
                <input
                  id="cp-value"
                  type="text"
                  value={value}
                  maxLength={STR_MAX}
                  onChange={(e) => setValue(e.target.value)}
                  placeholder="25%"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-cap" hint={H.coupons.cap}>Cap</FieldLabel>
                <input
                  id="cp-cap"
                  type="text"
                  value={cap}
                  maxLength={STR_MAX}
                  onChange={(e) => setCap(e.target.value)}
                  placeholder="₹500 or —"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-redeemed" hint={H.coupons.redeemed}>Redeemed</FieldLabel>
                <input
                  id="cp-redeemed"
                  type="text"
                  value={redeemed}
                  maxLength={STR_MAX}
                  onChange={(e) => setRedeemed(e.target.value)}
                  placeholder="0"
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-expires" hint={H.coupons.expires}>Expires</FieldLabel>
                <input
                  id="cp-expires"
                  type="text"
                  value={expires}
                  maxLength={STR_MAX}
                  onChange={(e) => setExpires(e.target.value)}
                  placeholder="2026-12-31"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="cp-status" hint={H.coupons.status}>Status</FieldLabel>
                <select id="cp-status" value={status} onChange={(e) => setStatus(e.target.value)}>
                  <option value="Active">Active</option>
                  <option value="Paused">Paused</option>
                  <option value="Expired">Expired</option>
                </select>
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create coupon'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Active codes</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Coupons and promotions</caption>
            <thead>
              <tr>
                <th scope="col">Code</th>
                <th scope="col">Type</th>
                <th scope="col">Value</th>
                <th scope="col">Cap</th>
                <th scope="col">Redeemed</th>
                <th scope="col">Expires</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={8}>Coupons could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={8}>No coupons yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <span className="mono-badge">{row.code}</span>
                    </td>
                    <td>{row.type}</td>
                    <td>{row.value}</td>
                    <td>{row.cap}</td>
                    <td>{row.redeemed}</td>
                    <td>{row.expires}</td>
                    <td>
                      <span
                        className={`status-chip ${String(row.status ?? '')
                          .toLowerCase()
                          .replace(/\s+/g, '-')}`}
                      >
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                        <button type="button" className="secondary-btn" onClick={() => startEdit(row)}>
                          Edit
                        </button>
                        <button
                          type="button"
                          className="secondary-btn"
                          disabled={deletingId === row.id}
                          onClick={() => void onDelete(row.id)}
                        >
                          {deletingId === row.id ? 'Removing…' : 'Remove'}
                        </button>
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
