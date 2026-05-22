import { useState } from 'react'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createWebhook, deleteWebhook, testWebhookDelivery, updateWebhook } from '../../lib/platformApi'

const URL_MAX = 2000
const EVENTS_MAX = 500
const SECRET_MIN = 4
const SECRET_MAX = 256

export default function WebhooksPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/platform/webhooks')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [url, setUrl] = useState('')
  const [events, setEvents] = useState('')
  const [secret, setSecret] = useState('')
  const [secretNew, setSecretNew] = useState('')
  const [active, setActive] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)
  const [testBusy, setTestBusy] = useState(false)
  const [testNotice, setTestNotice] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setUrl('')
    setEvents('')
    setSecret('')
    setSecretNew('')
    setActive(true)
    setFormError(null)
  }

  const toggleRegisterForm = () => {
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
    setUrl(row.url ?? '')
    setEvents(row.events ?? '')
    setSecret('')
    setSecretNew('')
    setActive(row.active !== false)
    setFormError(null)
    setShowForm(true)
  }

  const submit = async (e) => {
    e.preventDefault()
    const u = url.trim()
    const ev = events.trim()
    if (!u || !ev) {
      setFormError('URL and events are required.')
      return
    }
    if (!editingId) {
      const sec = secret.trim()
      if (sec.length < SECRET_MIN) {
        setFormError(`Signing secret must be at least ${SECRET_MIN} characters.`)
        return
      }
    }
    setSaving(true)
    setFormError(null)
    try {
      if (editingId) {
        const body = { url: u, events: ev, active }
        const ns = secretNew.trim()
        if (ns.length >= SECRET_MIN) body.secret = ns
        await updateWebhook(editingId, body)
      } else {
        await createWebhook({ url: u, events: ev, secret: secret.trim() })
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
    if (!window.confirm('Remove this webhook?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteWebhook(id)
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

  const sendTest = async () => {
    setTestBusy(true)
    setTestNotice(null)
    try {
      await testWebhookDelivery()
      setTestNotice({ ok: true, text: 'Test event queued for your organization.' })
    } catch (err) {
      setTestNotice({ ok: false, text: getApiErrorMessage(err) })
    } finally {
      setTestBusy(false)
    }
  }

  return (
    <FeaturePageShell
      eyebrow="Platform"
      title="Webhooks & events"
      subtitle="Notify partner systems when assets publish, subscriptions change, and other events occur."
      actions={
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button type="button" className="secondary-btn" disabled={testBusy} onClick={() => void sendTest()}>
            {testBusy ? 'Sending…' : 'Send test event'}
          </button>
          <button type="button" className="primary-btn" onClick={toggleRegisterForm}>
            {showForm ? 'Close form' : 'Add webhook'}
          </button>
        </div>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      {testNotice ? (
        <div
          className="dashboard-card"
          role="status"
          style={{
            marginBottom: '1rem',
            borderColor: testNotice.ok ? 'rgba(34, 197, 94, 0.35)' : 'rgba(248, 113, 113, 0.35)',
            background: testNotice.ok ? 'rgba(34, 197, 94, 0.08)' : 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ margin: 0, color: testNotice.ok ? undefined : '#fecaca' }}>
            {testNotice.text}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.5rem' }} onClick={() => setTestNotice(null)}>
            Dismiss
          </button>
        </div>
      ) : null}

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
            <h2>{editingId ? 'Edit webhook' : 'Add webhook'}</h2>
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
            Requires <strong>platform administrator</strong> access. Use an HTTPS URL. Events are a comma-separated
            list or free-text label stored for your integration team.
          </p>
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="wh-url" hint={H.webhooks.url}>
                  Endpoint URL
                </FieldLabel>
                <input
                  id="wh-url"
                  type="url"
                  value={url}
                  maxLength={URL_MAX}
                  onChange={(e) => setUrl(e.target.value)}
                  placeholder="https://partner.example.com/hooks/ott"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="wh-events" hint={H.webhooks.events}>
                  Events
                </FieldLabel>
                <input
                  id="wh-events"
                  type="text"
                  value={events}
                  maxLength={EVENTS_MAX}
                  onChange={(e) => setEvents(e.target.value)}
                  placeholder="title.published, subscription.changed"
                  required
                />
              </div>
              {editingId ? (
                <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                  <FieldLabel htmlFor="wh-secret-new" hint={H.webhooks.secretNew}>
                    New signing secret (optional)
                  </FieldLabel>
                  <input
                    id="wh-secret-new"
                    type="password"
                    value={secretNew}
                    maxLength={SECRET_MAX}
                    onChange={(e) => setSecretNew(e.target.value)}
                    placeholder={`Leave blank to keep current secret (${SECRET_MIN}+ chars to rotate)`}
                    autoComplete="new-password"
                  />
                </div>
              ) : (
                <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                  <FieldLabel htmlFor="wh-secret" hint={H.webhooks.secret}>
                    Signing secret
                  </FieldLabel>
                  <input
                    id="wh-secret"
                    type="password"
                    value={secret}
                    maxLength={SECRET_MAX}
                    onChange={(e) => setSecret(e.target.value)}
                    placeholder="Min 4 characters for HMAC"
                    autoComplete="new-password"
                    required
                  />
                </div>
              )}
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input id="wh-active" type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
                  <FieldLabel htmlFor="wh-active" hint={H.webhooks.active}>
                    Endpoint active
                  </FieldLabel>
                </div>
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create webhook'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Endpoints</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Webhooks</caption>
            <thead>
              <tr>
                <th scope="col">URL</th>
                <th scope="col">Events</th>
                <th scope="col">Active</th>
                <th scope="col">Secret</th>
                <th scope="col">Last delivery</th>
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
                  <td colSpan={6}>Webhooks could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={6}>No webhooks yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td style={{ maxWidth: '14rem', wordBreak: 'break-all' }}>{row.url}</td>
                    <td>{row.events}</td>
                    <td>
                      <span className={`status-chip ${row.active === false ? 'paused' : 'active'}`}>
                        {row.active === false ? 'Off' : 'On'}
                      </span>
                    </td>
                    <td>{row.secret}</td>
                    <td>{row.lastDelivery}</td>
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
