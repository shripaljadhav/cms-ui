import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

const STRATEGIES = [
  { value: 'editorial', label: 'Editorial' },
  { value: 'behavioral', label: 'Behavioral' },
  { value: 'cold_start', label: 'Cold start' },
]

export default function RecommendationRulesPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/personalization/strategies')
  const [open, setOpen] = useState(false)
  const [name, setName] = useState('')
  const [strategy, setStrategy] = useState('editorial')
  const [cohort, setCohort] = useState('')
  const [saving, setSaving] = useState(false)
  const [formError, setFormError] = useState(null)

  const closeModal = () => {
    setOpen(false)
    setFormError(null)
  }

  const onCreate = async (e) => {
    e.preventDefault()
    setFormError(null)
    const n = name.trim()
    if (!n) {
      setFormError('Strategy name is required.')
      return
    }
    setSaving(true)
    try {
      const qs = buildTenantQuery()
      await apiPost(`/api/personalization/strategies?${qs}`, {
        name: n,
        strategy,
        cohort: cohort.trim() || undefined,
        surfaces: ['home'],
        status: 'draft',
      })
      setName('')
      setCohort('')
      setStrategy('editorial')
      closeModal()
      retry()
    } catch (err) {
      setFormError(getApiErrorMessage(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Personalization"
      title="Recommendation rules"
      subtitle="Blend editorial weights, collaborative filters, and experiments for home rails and detail carousels."
      actions={
        <button type="button" className="primary-btn" onClick={() => setOpen(true)}>
          New strategy
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      <div className="dashboard-card">
        <div className="section-header">
          <h2>Strategies</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Define how recommendations blend editorial choices, popularity, and experiments.
        </p>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Strategy</th>
                <th>Cohort</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={4}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={4}>No recommendation strategies yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.strategy}</td>
                    <td>{row.cohort ?? '—'}</td>
                    <td>
                      <span
                        className={`status-chip ${String(row.status).toLowerCase() === 'live' ? 'active' : 'review'}`}
                      >
                        {row.status}
                      </span>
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
          aria-label="New recommendation strategy"
          onClick={closeModal}
        >
          <div className="video-preview-dialog" onClick={(ev) => ev.stopPropagation()} style={{ maxWidth: '26rem' }}>
            <div className="video-preview-dialog-head">
              <h3 className="video-preview-title">New strategy</h3>
              <button type="button" className="secondary-btn" onClick={closeModal}>
                Close
              </button>
            </div>
            <form onSubmit={onCreate} className="page-subtitle" style={{ marginTop: '0.75rem' }}>
              <FieldLabel className="card-label" htmlFor="strat-name" hint={H.recommendations.name} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Name
              </FieldLabel>
              <input
                id="strat-name"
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
                placeholder="e.g. Home hero — sports weekend"
              />
              <FieldLabel className="card-label" htmlFor="strat-type" hint={H.recommendations.strategyType} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Strategy type
              </FieldLabel>
              <select
                id="strat-type"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.9)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={strategy}
                onChange={(ev) => setStrategy(ev.target.value)}
              >
                {STRATEGIES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
              <FieldLabel className="card-label" htmlFor="strat-cohort" hint={H.recommendations.cohort} style={{ display: 'block', marginBottom: '0.35rem' }}>
                Cohort (optional)
              </FieldLabel>
              <input
                id="strat-cohort"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.65rem',
                  marginBottom: '0.75rem',
                  background: 'rgba(15, 23, 42, 0.6)',
                  border: '1px solid rgba(148, 163, 184, 0.35)',
                  borderRadius: '6px',
                  color: '#e2e8f0',
                }}
                value={cohort}
                onChange={(ev) => setCohort(ev.target.value)}
                placeholder="e.g. Premium IN"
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
                  {saving ? 'Creating…' : 'Create strategy'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </FeaturePageShell>
  )
}
