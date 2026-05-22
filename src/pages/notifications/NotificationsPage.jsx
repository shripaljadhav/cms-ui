import { useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { useTenantApiObject } from '../../hooks/useTenantApiObject'
import { apiDelete, apiPost, getApiErrorMessage } from '../../lib/api'
import { buildTenantQuery } from '../../lib/tenantQuery'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

export default function NotificationsPage() {
  const campaigns = useTenantApiList('/api/notifications/campaigns')
  const templates = useTenantApiList('/api/notifications/templates')
  const kpis = useTenantApiObject('/api/analytics/kpis')

  const [campForm, setCampForm] = useState({
    name: '',
    channel: 'push',
    audience: 'all',
    schedule: '',
    templateId: '',
  })
  const [tplForm, setTplForm] = useState({ name: '', channel: 'email', subject: '', body: '', note: '' })
  const [err, setErr] = useState(null)
  const [busy, setBusy] = useState(false)
  const q = () => buildTenantQuery()

  const createCampaign = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await apiPost(`/api/notifications/campaigns?${q()}`, {
        name: campForm.name.trim(),
        channel: campForm.channel,
        audience: campForm.audience.trim(),
        schedule: campForm.schedule.trim() || undefined,
        templateId: campForm.templateId.trim() || undefined,
        status: 'draft',
      })
      setCampForm({ name: '', channel: 'push', audience: 'all', schedule: '', templateId: '' })
      campaigns.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const createTemplate = async (e) => {
    e.preventDefault()
    setBusy(true)
    setErr(null)
    try {
      await apiPost(`/api/notifications/templates?${q()}`, {
        name: tplForm.name.trim(),
        channel: tplForm.channel,
        subject: tplForm.subject.trim() || undefined,
        body: tplForm.body.trim(),
        note: tplForm.note.trim() || undefined,
      })
      setTplForm({ name: '', channel: 'email', subject: '', body: '', note: '' })
      templates.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    } finally {
      setBusy(false)
    }
  }

  const removeCampaign = async (id) => {
    if (!window.confirm('Delete this campaign?')) return
    try {
      await apiDelete(`/api/notifications/campaigns/${id}?${q()}`)
      campaigns.retry()
    } catch (ex) {
      setErr(getApiErrorMessage(ex))
    }
  }

  const activeCampaigns = campaigns.rows.filter((c) => c.status === 'active' || c.status === 'scheduled').length

  return (
    <FeaturePageShell
      eyebrow="Lifecycle messaging"
      title="Notifications"
      subtitle="Push, email, and SMS campaigns and message templates."
    >
      {err ? <FetchErrorBanner message={err} onRetry={() => setErr(null)} /> : null}

      <div className="dashboard-grid" style={{ marginBottom: 24 }}>
        <div className="dashboard-card">
          <p className="section-eyebrow">Active / scheduled campaigns</p>
          <p className="metric-value">{campaigns.loading ? '…' : activeCampaigns}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Templates</p>
          <p className="metric-value">{templates.loading ? '…' : templates.rows.length}</p>
        </div>
        <div className="dashboard-card">
          <p className="section-eyebrow">Modeled reach (KPI)</p>
          <p className="metric-value">{kpis.loading ? '…' : kpis.data?.modeledMau?.toLocaleString?.() ?? '—'}</p>
          <p className="page-subtitle" style={{ marginTop: 8, fontSize: 12 }}>
            {kpis.data?.modeledMauNote ?? ''}
          </p>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Create campaign</h2>
        <form className="form-grid" onSubmit={createCampaign}>
          <div>
            <FieldLabel hint={H.notifications.campaignName}>Name</FieldLabel>
            <input value={campForm.name} onChange={(e) => setCampForm({ ...campForm, name: e.target.value })} required />
          </div>
          <div>
            <FieldLabel hint={H.notifications.channel}>Channel</FieldLabel>
            <select value={campForm.channel} onChange={(e) => setCampForm({ ...campForm, channel: e.target.value })}>
              <option value="push">push</option>
              <option value="email">email</option>
              <option value="sms">sms</option>
            </select>
          </div>
          <div>
            <FieldLabel hint={H.notifications.audience}>Audience key</FieldLabel>
            <input value={campForm.audience} onChange={(e) => setCampForm({ ...campForm, audience: e.target.value })} />
          </div>
          <div>
            <FieldLabel hint={H.notifications.schedule}>Schedule</FieldLabel>
            <input value={campForm.schedule} onChange={(e) => setCampForm({ ...campForm, schedule: e.target.value })} placeholder="Cron or label" />
          </div>
          <div>
            <FieldLabel hint={H.notifications.templateId}>Template ID (optional)</FieldLabel>
            <input value={campForm.templateId} onChange={(e) => setCampForm({ ...campForm, templateId: e.target.value })} placeholder="cuid" />
          </div>
          <div style={{ alignSelf: 'end' }}>
            <button type="submit" className="primary-btn" disabled={busy}>
              Create
            </button>
          </div>
        </form>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">Campaign schedule</h2>
        <FetchErrorBanner message={campaigns.error} onRetry={campaigns.retry} />
        <div className="table-wrap">
          <table className="dashboard-table">
            <thead>
              <tr>
                <th>Campaign</th>
                <th>Channel</th>
                <th>Audience</th>
                <th>Schedule</th>
                <th>Status</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {campaigns.loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : campaigns.rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No campaigns.</td>
                </tr>
              ) : (
                campaigns.rows.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>{c.channel}</td>
                    <td>{c.audience}</td>
                    <td>{c.schedule ?? '—'}</td>
                    <td>
                      <span className={`status-chip ${c.status}`}>{c.status}</span>
                    </td>
                    <td>
                      <button type="button" className="secondary-btn" onClick={() => removeCampaign(c.id)}>
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card" style={{ marginBottom: 24 }}>
        <h2 className="section-header">New template</h2>
        <form onSubmit={createTemplate}>
          <div className="form-grid">
            <div>
              <FieldLabel hint={H.notifications.templateName}>Name</FieldLabel>
              <input value={tplForm.name} onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })} required />
            </div>
            <div>
              <FieldLabel hint={H.notifications.channel}>Channel</FieldLabel>
              <select value={tplForm.channel} onChange={(e) => setTplForm({ ...tplForm, channel: e.target.value })}>
                <option value="push">push</option>
                <option value="email">email</option>
                <option value="sms">sms</option>
              </select>
            </div>
            <div>
              <FieldLabel hint={H.notifications.subject}>Subject (email)</FieldLabel>
              <input value={tplForm.subject} onChange={(e) => setTplForm({ ...tplForm, subject: e.target.value })} />
            </div>
          </div>
          <div style={{ display: 'block', marginTop: 12 }}>
            <FieldLabel hint={H.notifications.body}>Body</FieldLabel>
            <textarea
              rows={3}
              value={tplForm.body}
              onChange={(e) => setTplForm({ ...tplForm, body: e.target.value })}
              required
              style={{ width: '100%' }}
            />
          </div>
          <div style={{ display: 'block', marginTop: 12 }}>
            <FieldLabel hint={H.notifications.templateNote}>Note</FieldLabel>
            <input value={tplForm.note} onChange={(e) => setTplForm({ ...tplForm, note: e.target.value })} style={{ width: '100%' }} />
          </div>
          <button type="submit" className="primary-btn" style={{ marginTop: 12 }} disabled={busy}>
            Save template
          </button>
        </form>
      </div>

      <div className="dashboard-card">
        <h2 className="section-header">Template library</h2>
        <FetchErrorBanner message={templates.error} onRetry={templates.retry} />
        <div className="reward-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 16 }}>
          {templates.loading ? (
            <p>Loading…</p>
          ) : templates.rows.length === 0 ? (
            <p>No templates.</p>
          ) : (
            templates.rows.map((t) => (
              <article key={t.id} className="reward-card">
                <span className="details-badge">{t.channel}</span>
                <h4>{t.name}</h4>
                <p>{t.note ?? t.body?.slice(0, 120)}</p>
              </article>
            ))
          )}
        </div>
      </div>
    </FeaturePageShell>
  )
}
