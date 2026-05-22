import { useEffect, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createTaxRail, deleteTaxRail, downloadJsonFile, fetchTaxRailsExport, updateTaxRail } from '../../lib/monetizationApi'

const STR_MAX = 200

export default function TaxInvoicingPage() {
  const location = useLocation()
  const { rows, loading, error, retry } = useTenantApiList('/api/monetization/tax-rails')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [region, setRegion] = useState('')
  const [provider, setProvider] = useState('')
  const [rate, setRate] = useState('')
  const [invoice, setInvoice] = useState('')
  const [status, setStatus] = useState('Active')
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)
  const [exportBusy, setExportBusy] = useState(false)

  const clearForm = () => {
    setEditingId(null)
    setRegion('')
    setProvider('')
    setRate('')
    setInvoice('')
    setStatus('Active')
    setFormError(null)
  }

  const toggleForm = () => {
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
    setRegion(row.region ?? '')
    setProvider(row.provider ?? '')
    setRate(row.rate ?? '')
    setInvoice(row.invoice ?? '')
    setStatus(row.status ?? 'Active')
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const r = region.trim()
    const p = provider.trim()
    const rt = rate.trim()
    const inv = invoice.trim()
    if (!r || !p || !rt || !inv) {
      setFormError('Region, provider, rate logic, and invoice template are required.')
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const body = {
        region: r,
        provider: p,
        rate: rt,
        invoice: inv,
        status: status.trim() || 'Active',
      }
      if (editingId) {
        await updateTaxRail(editingId, body)
      } else {
        await createTaxRail(body)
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

  useEffect(() => {
    if (location.hash !== '#tax-rails') return
    const t = window.setTimeout(() => {
      document.getElementById('tax-rails')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 100)
    return () => window.clearTimeout(t)
  }, [location.hash])

  const downloadSampleExport = async () => {
    setExportBusy(true)
    setFormError(null)
    try {
      const data = await fetchTaxRailsExport()
      downloadJsonFile(data, `tax-rails-export-${new Date().toISOString().slice(0, 10)}.json`)
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setExportBusy(false)
    }
  }

  const onDelete = async (id) => {
    if (!window.confirm('Remove this tax rail?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteTaxRail(id)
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
      title="Tax & invoicing"
      subtitle="GST / VAT / OSS configuration, invoice numbering, e-invoice hooks, and dunning letterheads."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" disabled={exportBusy} onClick={downloadSampleExport}>
            {exportBusy ? 'Preparing…' : 'Download tax export'}
          </button>
          <button type="button" className="primary-btn" onClick={toggleForm}>
            {showForm ? 'Close form' : 'Add tax rail'}
          </button>
        </div>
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
            <h2>{editingId ? 'Edit tax rail' : 'Add tax rail'}</h2>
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
            Region codes must be unique for your organization (e.g. <code>IN</code>, <code>EU-OSS</code>).
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="tax-region" hint={H.tax.region}>Region</FieldLabel>
                <input
                  id="tax-region"
                  type="text"
                  value={region}
                  maxLength={STR_MAX}
                  onChange={(e) => setRegion(e.target.value)}
                  placeholder="IN"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="tax-provider" hint={H.tax.provider}>Provider</FieldLabel>
                <input
                  id="tax-provider"
                  type="text"
                  value={provider}
                  maxLength={STR_MAX}
                  onChange={(e) => setProvider(e.target.value)}
                  placeholder="GST network"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="tax-rate" hint={H.tax.rateLogic}>Rate logic</FieldLabel>
                <input
                  id="tax-rate"
                  type="text"
                  value={rate}
                  maxLength={STR_MAX}
                  onChange={(e) => setRate(e.target.value)}
                  placeholder="18% standard · 5% reduced"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="tax-invoice" hint={H.tax.invoiceTemplate}>Invoice template</FieldLabel>
                <input
                  id="tax-invoice"
                  type="text"
                  value={invoice}
                  maxLength={STR_MAX}
                  onChange={(e) => setInvoice(e.target.value)}
                  placeholder="INV-{seq} · e-invoice ready"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="tax-status" hint={H.tax.status}>Status</FieldLabel>
                <input
                  id="tax-status"
                  type="text"
                  value={status}
                  maxLength={64}
                  onChange={(e) => setStatus(e.target.value)}
                  placeholder="Active"
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create tax rail'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card" id="tax-rails">
        <div className="section-header">
          <h2>Tax rails</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Tax rails</caption>
            <thead>
              <tr>
                <th scope="col">Region</th>
                <th scope="col">Provider</th>
                <th scope="col">Rate logic</th>
                <th scope="col">Invoice</th>
                <th scope="col">Status</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>Tax rails could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No tax configurations yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.region}</td>
                    <td>{row.provider}</td>
                    <td>{row.rate}</td>
                    <td>{row.invoice}</td>
                    <td>
                      <span className="status-chip active">{row.status}</span>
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
