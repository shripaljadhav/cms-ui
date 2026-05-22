import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { apiPatch, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import { PRODUCT_UI } from '../../config/productUi'
import CatalogTitlePicker from '../../components/common/CatalogTitlePicker'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

const STATUSES = ['queued', 'running', 'succeeded', 'failed', 'cancelled']
const MODELS = ['gpt-4.1-mini', 'gpt-4.1', 'gpt-4o-mini']
const COVERAGE_OPTIONS = ['Catalog subset', 'Full catalog', 'Recent uploads', 'Compliance sample']

export default function AIContentOpsPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/ai/jobs')
  const [form, setForm] = useState({
    name: '',
    model: 'gpt-4.1-mini',
    coverage: 'Catalog subset',
    contentId: '',
  })
  const [busy, setBusy] = useState(false)
  const [localErr, setLocalErr] = useState(null)
  const q = () => buildTenantQuery()

  const createJob = async (e) => {
    e.preventDefault()
    setBusy(true)
    setLocalErr(null)
    try {
      await apiPost(`/api/ai/jobs?${q()}`, {
        name: form.name.trim(),
        model: form.model.trim(),
        coverage: form.coverage.trim(),
        contentId: form.contentId.trim() || undefined,
        status: 'queued',
        qa: 'pending',
      })
      setForm({ name: '', model: 'gpt-4.1-mini', coverage: 'Catalog subset', contentId: '' })
      retry()
    } catch (ex) {
      setLocalErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const setStatus = async (id, status) => {
    setLocalErr(null)
    try {
      await apiPatch(`/api/ai/jobs/${id}?${q()}`, { status })
      retry()
    } catch (ex) {
      setLocalErr(getApiErrorMessage(ex))
    }
  }

  return (
    <FeaturePageShell
      eyebrow="AI & automation"
      title="AI content ops"
      subtitle="Automated enrichment and moderation with human review when needed."
      actions={
        PRODUCT_UI ? null : (
          <span className="section-eyebrow" style={{ textTransform: 'none' }}>
            Available models are set by your platform administrator
          </span>
        )
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />
      {localErr ? <FetchErrorBanner message={localErr} onRetry={() => setLocalErr(null)} /> : null}

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Enqueue job</h2>
        <form className="form-grid" onSubmit={createJob}>
          <div>
            <FieldLabel htmlFor="ai-job-name" hint={H.ai.jobName}>
              Job name
            </FieldLabel>
            <input
              id="ai-job-name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              required
            />
          </div>
          <div>
            <FieldLabel htmlFor="ai-job-model" hint={H.ai.model}>
              Model
            </FieldLabel>
            <select
              id="ai-job-model"
              value={form.model}
              onChange={(e) => setForm({ ...form, model: e.target.value })}
              required
            >
              {MODELS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel htmlFor="ai-job-coverage" hint={H.ai.coverage}>
              Coverage
            </FieldLabel>
            <select
              id="ai-job-coverage"
              value={form.coverage}
              onChange={(e) => setForm({ ...form, coverage: e.target.value })}
              required
            >
              {COVERAGE_OPTIONS.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div>
            <CatalogTitlePicker
              id="ai-job-content-id"
              optional
              value={form.contentId}
              onChange={(id) => setForm({ ...form, contentId: id })}
              hint={H.ai.contentId}
              label="Catalog title (optional)"
            />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              Queue job
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Jobs</h2>
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Job</th>
                <th>Model</th>
                <th>Coverage</th>
                <th>QA</th>
                <th>Status</th>
                <th>Set status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No jobs.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.model}</td>
                    <td>{row.coverage}</td>
                    <td>{row.qa}</td>
                    <td>
                      <span className="status-chip">{row.status}</span>
                    </td>
                    <td>
                      <select
                        className="table-inline-select"
                        aria-label={`Status for ${row.name}`}
                        value={row.status}
                        onChange={(e) => setStatus(row.id, e.target.value)}
                      >
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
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
