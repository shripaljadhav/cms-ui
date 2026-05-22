import { useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import FieldLabel from '../../components/common/FieldLabel'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { H } from '../../lib/fieldHints'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { useTenantApiList } from '../../hooks/useTenantApiList'
import { createGeoRule, deleteGeoRule, updateGeoRule } from '../../lib/distributionApi'
import {
  GEO_ACTION_OPTIONS,
  GEO_COUNTRY_OPTIONS,
  MATCH_PRESET_OPTIONS,
  VPN_HANDLING_OPTIONS,
  normalizeGeoAction,
  normalizeVpnHandling,
  parseMatchPreset,
  resolveMatchExpression,
} from '../../lib/geoPolicyOptions'

const FIELD_MAX = 240

function loadFormFromRow(row) {
  const parsed = parseMatchPreset(row?.match ?? '')
  return {
    rule: row?.rule ?? '',
    matchPreset: parsed.preset,
    matchCountries: parsed.countries,
    matchCustom: parsed.custom,
    action: normalizeGeoAction(row?.action),
    vpn: normalizeVpnHandling(row?.vpn),
  }
}

export default function GeoPolicyPage() {
  const { rows, loading, error, retry } = useTenantApiList('/api/distribution/geo')

  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [rule, setRule] = useState('')
  const [matchPreset, setMatchPreset] = useState('countries')
  const [matchCountries, setMatchCountries] = useState([])
  const [matchCustom, setMatchCustom] = useState('')
  const [action, setAction] = useState(GEO_ACTION_OPTIONS[0].value)
  const [vpn, setVpn] = useState(VPN_HANDLING_OPTIONS[0].value)
  const [saving, setSaving] = useState(false)
  const [deletingId, setDeletingId] = useState(null)
  const [formError, setFormError] = useState(null)

  const clearForm = () => {
    setEditingId(null)
    setRule('')
    setMatchPreset('countries')
    setMatchCountries([])
    setMatchCustom('')
    setAction(GEO_ACTION_OPTIONS[0].value)
    setVpn(VPN_HANDLING_OPTIONS[0].value)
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
    const f = loadFormFromRow(row)
    setEditingId(row.id)
    setRule(f.rule)
    setMatchPreset(f.matchPreset)
    setMatchCountries(f.matchCountries)
    setMatchCustom(f.matchCustom)
    setAction(f.action)
    setVpn(f.vpn)
    setFormError(null)
    setShowForm(true)
  }

  const toggleCountry = (code) => {
    setMatchCountries((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code].sort(),
    )
  }

  const submit = async (e) => {
    e.preventDefault()
    const r = rule.trim()
    const m = resolveMatchExpression(matchPreset, matchCountries, matchCustom)
    const a = action
    const v = vpn
    if (!r) {
      setFormError('Rule name is required.')
      return
    }
    if (!m) {
      setFormError(
        matchPreset === 'countries'
          ? 'Select at least one country, or switch to Custom / Global.'
          : 'Match expression is required.',
      )
      return
    }
    setSaving(true)
    setFormError(null)
    try {
      const payload = { rule: r, match: m, action: a, vpn: v }
      if (editingId) {
        await updateGeoRule(editingId, payload)
      } else {
        await createGeoRule(payload)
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
    if (!window.confirm('Remove this geo / VPN rule?')) return
    setDeletingId(id)
    setFormError(null)
    try {
      await deleteGeoRule(id)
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
      eyebrow="Distribution"
      title="Geo, VPN & policy"
      subtitle="Regional allowlists, travel rules, VPN mitigation tiers, and token binding for playback."
      actions={
        <button type="button" className="primary-btn" onClick={toggleHeaderForm}>
          {showForm ? 'Close form' : 'Add rule'}
        </button>
      }
    >
      <FetchErrorBanner message={error} onRetry={retry} />

      <div
        className="dashboard-card"
        style={{ marginBottom: '1.25rem', padding: '0.85rem 1rem', background: 'rgba(99, 102, 241, 0.06)' }}
      >
        <p className="page-subtitle" style={{ margin: 0 }}>
          <strong>Allow several countries:</strong> one rule, <em>Match → Specific countries</em>, select IN + US + GB,
          Action → <em>Allow full SVOD</em>.
          <br />
          <strong>Block some countries:</strong> add a <em>second</em> rule with those countries only and Action →{' '}
          <em>Deny playback</em>. If both rules match, <strong>deny wins</strong>. Countries with no matching rule are not
          blocked by geo alone (rights windows and entitlements still apply).
        </p>
      </div>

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
            <h2>{editingId ? 'Edit geo / VPN rule' : 'New geo / VPN rule'}</h2>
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
          <form onSubmit={submit} className="form-section">
            {formError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {formError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel htmlFor="geo-rule" hint={H.geo.rule}>
                  Rule name
                </FieldLabel>
                <input
                  id="geo-rule"
                  type="text"
                  value={rule}
                  maxLength={FIELD_MAX}
                  onChange={(e) => setRule(e.target.value)}
                  placeholder="India + US allowlist"
                  required
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="geo-match-preset" hint={H.geo.match}>
                  Match type
                </FieldLabel>
                <select
                  id="geo-match-preset"
                  value={matchPreset}
                  onChange={(e) => setMatchPreset(e.target.value)}
                >
                  {MATCH_PRESET_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="geo-action" hint={H.geo.action}>
                  Action
                </FieldLabel>
                <select id="geo-action" value={action} onChange={(e) => setAction(e.target.value)} required>
                  {GEO_ACTION_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="geo-vpn" hint={H.geo.vpn}>
                  VPN handling
                </FieldLabel>
                <select id="geo-vpn" value={vpn} onChange={(e) => setVpn(e.target.value)} required>
                  {VPN_HANDLING_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {matchPreset === 'countries' ? (
              <div className="form-field full-span" style={{ marginTop: '0.75rem' }}>
                <FieldLabel hint="Select every country this rule applies to. Stored as Geo = IN, US, GB.">
                  Countries
                </FieldLabel>
                <div
                  style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.5rem 1rem',
                    marginTop: '0.35rem',
                  }}
                >
                  {GEO_COUNTRY_OPTIONS.map((c) => (
                    <label
                      key={c.code}
                      style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontSize: '13px' }}
                    >
                      <input
                        type="checkbox"
                        checked={matchCountries.includes(c.code)}
                        onChange={() => toggleCountry(c.code)}
                      />
                      {c.label}
                    </label>
                  ))}
                </div>
                {matchCountries.length > 0 ? (
                  <p className="page-subtitle" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                    Saved match: <span className="mono-badge">{resolveMatchExpression('countries', matchCountries, '')}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            {matchPreset === 'custom' ? (
              <div className="form-field full-span" style={{ marginTop: '0.75rem' }}>
                <FieldLabel htmlFor="geo-match-custom" hint="Advanced: Geo = IN, US or EU residency">
                  Custom match
                </FieldLabel>
                <input
                  id="geo-match-custom"
                  type="text"
                  value={matchCustom}
                  maxLength={FIELD_MAX}
                  onChange={(e) => setMatchCustom(e.target.value)}
                  placeholder="Geo = IN, US, GB"
                  required
                />
              </div>
            ) : null}

            {matchPreset === 'global' || matchPreset === 'eu' ? (
              <p className="page-subtitle" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
                Match: <span className="mono-badge">{resolveMatchExpression(matchPreset, [], '')}</span>
              </p>
            ) : null}

            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Save changes' : 'Create rule'}
              </button>
            </div>
          </form>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Rules</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Geo and VPN rules</caption>
            <thead>
              <tr>
                <th scope="col">Rule</th>
                <th scope="col">Match</th>
                <th scope="col">Action</th>
                <th scope="col">VPN handling</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={5}>Rules could not be loaded.</td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={5}>No geo rules yet.</td>
                </tr>
              ) : (
                rows.map((row) => (
                  <tr key={row.id}>
                    <td>{row.rule}</td>
                    <td>{row.match}</td>
                    <td>{row.action}</td>
                    <td>{normalizeVpnHandling(row.vpn)}</td>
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

      <p className="page-subtitle" style={{ marginTop: '1.25rem' }}>
        These rules apply when the system decides if playback is allowed. From{' '}
        <Link to="/content">Content library</Link>, use <strong>Playback</strong> on a title or open the title and go to{' '}
        <strong>Playback preview</strong> to check allow, deny, and VPN handling.
      </p>
    </FeaturePageShell>
  )
}
