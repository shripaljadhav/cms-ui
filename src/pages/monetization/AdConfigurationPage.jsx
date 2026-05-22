import { useCallback, useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import FieldLabel, { HintIcon } from '../../components/common/FieldLabel'
import FetchErrorBanner from '../../components/common/FetchErrorBanner'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import {
  AD_SCENARIO_STATUS_OPTIONS,
  GENRE_BLACKLIST_PRESETS,
  SCENARIO_BEHAVIOR_PRESETS,
  SCENARIO_COVERAGE_PRESETS,
  TARGETING_SCOPE_OPTIONS,
  VAST_VERSION_OPTIONS,
} from '../../lib/adsPolicyOptions'
import {
  createAdScenario,
  createGenreBlacklistItem,
  createTargetingKey,
  deleteAdCreative,
  deleteAdScenario,
  deleteGenreBlacklistItem,
  deleteTargetingKey,
  fetchAdPolicy,
  uploadAdCreative,
  updateAdPolicy,
  updateAdScenario,
  updateGenreBlacklistItem,
  updateTargetingKey,
} from '../../lib/monetizationApi'
import { useTenantApiList } from '../../hooks/useTenantApiList'

const STR_MAX = 240

export default function AdConfigurationPage() {
  const {
    rows: adScenarios,
    loading: scenariosLoading,
    error: scenariosError,
    retry: retryScenarios,
  } = useTenantApiList('/api/monetization/ads/scenarios')

  const {
    rows: targetingKeys,
    loading: keysLoading,
    error: keysError,
    retry: retryKeys,
  } = useTenantApiList('/api/monetization/ads/targeting-keys')

  const {
    rows: genreBlacklist,
    loading: genreLoading,
    error: genreError,
    retry: retryGenres,
  } = useTenantApiList('/api/monetization/ads/genre-blacklist')

  const {
    rows: adCreatives,
    loading: creativesLoading,
    error: creativesError,
    retry: retryCreatives,
  } = useTenantApiList('/api/monetization/ads/creatives')

  const [showScenarioForm, setShowScenarioForm] = useState(false)
  const [editingScenarioId, setEditingScenarioId] = useState(null)
  const [scenarioTitle, setScenarioTitle] = useState('')
  const [scenarioCoverage, setScenarioCoverage] = useState('')
  const [scenarioBehavior, setScenarioBehavior] = useState('')
  const [scenarioStatus, setScenarioStatus] = useState('Active')
  const [scenarioVastTemplate, setScenarioVastTemplate] = useState('')
  const [scenarioSaving, setScenarioSaving] = useState(false)
  const [scenarioDeletingId, setScenarioDeletingId] = useState(null)
  const [scenarioFormError, setScenarioFormError] = useState(null)

  const [showKeyForm, setShowKeyForm] = useState(false)
  const [editingKeyId, setEditingKeyId] = useState(null)
  const [tkKey, setTkKey] = useState('')
  const [tkValue, setTkValue] = useState('')
  const [tkScope, setTkScope] = useState('')
  const [tkSaving, setTkSaving] = useState(false)
  const [tkDeletingId, setTkDeletingId] = useState(null)
  const [tkFormError, setTkFormError] = useState(null)

  const [showGenreForm, setShowGenreForm] = useState(false)
  const [editingGenreId, setEditingGenreId] = useState(null)
  const [genreName, setGenreName] = useState('')
  const [genreSaving, setGenreSaving] = useState(false)
  const [genreDeletingId, setGenreDeletingId] = useState(null)
  const [genreFormError, setGenreFormError] = useState(null)

  const creativeFileRef = useRef(null)
  const [creativeName, setCreativeName] = useState('')
  const [creativeUploading, setCreativeUploading] = useState(false)
  const [creativeUploadError, setCreativeUploadError] = useState(null)
  const [creativeDeletingId, setCreativeDeletingId] = useState(null)

  const [policy, setPolicy] = useState(null)
  const [policyLoading, setPolicyLoading] = useState(true)
  const [policyError, setPolicyError] = useState(null)
  const [policySaving, setPolicySaving] = useState(false)
  const [policySaveError, setPolicySaveError] = useState(null)

  const loadPolicy = useCallback(async (signal) => {
    setPolicyError(null)
    setPolicyLoading(true)
    try {
      const row = await fetchAdPolicy({ signal })
      setPolicy(row)
    } catch (err) {
      if (err?.name === 'AbortError') return
      setPolicyError(getApiErrorMessage(err))
      setPolicy(null)
    } finally {
      setPolicyLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    void loadPolicy(ac.signal)
    return () => ac.abort()
  }, [loadPolicy])

  const patchPolicy = async (patch) => {
    setPolicySaving(true)
    setPolicySaveError(null)
    try {
      const row = await updateAdPolicy(patch)
      setPolicy(row)
    } catch (err) {
      setPolicySaveError(getApiErrorMessage(err))
    } finally {
      setPolicySaving(false)
    }
  }

  const combinedError =
    scenariosError || keysError || genreError || creativesError || policyError
  const retryAll = () => {
    retryScenarios()
    retryKeys()
    retryGenres()
    retryCreatives()
    void loadPolicy()
  }

  const clearScenarioForm = () => {
    setEditingScenarioId(null)
    setScenarioTitle('')
    setScenarioCoverage('')
    setScenarioBehavior('')
    setScenarioStatus('Active')
    setScenarioVastTemplate('')
    setScenarioFormError(null)
  }

  const toggleScenarioForm = () => {
    if (showScenarioForm) {
      clearScenarioForm()
      setShowScenarioForm(false)
    } else {
      clearScenarioForm()
      setShowScenarioForm(true)
    }
  }

  const startEditScenario = (row) => {
    setEditingScenarioId(row.id)
    setScenarioTitle(row.title ?? '')
    setScenarioCoverage(row.coverage ?? '')
    setScenarioBehavior(row.behavior ?? '')
    setScenarioStatus(row.status ?? 'Active')
    setScenarioVastTemplate(row.vastEndpointTemplate ?? '')
    setScenarioFormError(null)
    setShowScenarioForm(true)
  }

  const submitScenario = async (e) => {
    e.preventDefault()
    const t = scenarioTitle.trim()
    const cov = scenarioCoverage.trim()
    const beh = scenarioBehavior.trim()
    if (!t || !cov || !beh) {
      setScenarioFormError('Title, coverage, and behavior are required.')
      return
    }
    setScenarioSaving(true)
    setScenarioFormError(null)
    try {
      const vast = scenarioVastTemplate.trim()
      const body = {
        title: t,
        coverage: cov,
        behavior: beh,
        status: scenarioStatus.trim() || 'Active',
        vastEndpointTemplate: vast || null,
      }
      if (editingScenarioId) {
        await updateAdScenario(editingScenarioId, body)
      } else {
        await createAdScenario(body)
      }
      clearScenarioForm()
      setShowScenarioForm(false)
      retryScenarios()
    } catch (err) {
      setScenarioFormError(getApiErrorMessage(err))
    } finally {
      setScenarioSaving(false)
    }
  }

  const onDeleteScenario = async (id) => {
    if (!window.confirm('Remove this ad scenario?')) return
    setScenarioDeletingId(id)
    setScenarioFormError(null)
    try {
      await deleteAdScenario(id)
      if (editingScenarioId === id) {
        clearScenarioForm()
        setShowScenarioForm(false)
      }
      retryScenarios()
    } catch (err) {
      setScenarioFormError(getApiErrorMessage(err))
    } finally {
      setScenarioDeletingId(null)
    }
  }

  const clearKeyForm = () => {
    setEditingKeyId(null)
    setTkKey('')
    setTkValue('')
    setTkScope('')
    setTkFormError(null)
  }

  const toggleKeyForm = () => {
    if (showKeyForm) {
      clearKeyForm()
      setShowKeyForm(false)
    } else {
      clearKeyForm()
      setShowKeyForm(true)
    }
  }

  const startEditKey = (row) => {
    setEditingKeyId(row.id)
    setTkKey(row.key ?? '')
    setTkValue(row.value ?? '')
    setTkScope(row.scope ?? '')
    setTkFormError(null)
    setShowKeyForm(true)
  }

  const submitKey = async (e) => {
    e.preventDefault()
    const k = tkKey.trim()
    const v = tkValue.trim()
    const s = tkScope.trim()
    if (!k || !v || !s) {
      setTkFormError('Key, sample value, and scope are required.')
      return
    }
    setTkSaving(true)
    setTkFormError(null)
    try {
      const body = { key: k, value: v, scope: s }
      if (editingKeyId) {
        await updateTargetingKey(editingKeyId, body)
      } else {
        await createTargetingKey(body)
      }
      clearKeyForm()
      setShowKeyForm(false)
      retryKeys()
    } catch (err) {
      setTkFormError(getApiErrorMessage(err))
    } finally {
      setTkSaving(false)
    }
  }

  const onDeleteKey = async (id) => {
    if (!window.confirm('Remove this targeting key?')) return
    setTkDeletingId(id)
    setTkFormError(null)
    try {
      await deleteTargetingKey(id)
      if (editingKeyId === id) {
        clearKeyForm()
        setShowKeyForm(false)
      }
      retryKeys()
    } catch (err) {
      setTkFormError(getApiErrorMessage(err))
    } finally {
      setTkDeletingId(null)
    }
  }

  const clearGenreForm = () => {
    setEditingGenreId(null)
    setGenreName('')
    setGenreFormError(null)
  }

  const toggleGenreForm = () => {
    if (showGenreForm) {
      clearGenreForm()
      setShowGenreForm(false)
    } else {
      clearGenreForm()
      setShowGenreForm(true)
    }
  }

  const startEditGenre = (row) => {
    setEditingGenreId(row.id)
    setGenreName(row.genre ?? '')
    setGenreFormError(null)
    setShowGenreForm(true)
  }

  const submitGenre = async (e) => {
    e.preventDefault()
    const g = genreName.trim()
    if (!g) {
      setGenreFormError('Genre name is required.')
      return
    }
    setGenreSaving(true)
    setGenreFormError(null)
    try {
      if (editingGenreId) {
        await updateGenreBlacklistItem(editingGenreId, { genre: g })
      } else {
        await createGenreBlacklistItem({ genre: g })
      }
      clearGenreForm()
      setShowGenreForm(false)
      retryGenres()
    } catch (err) {
      setGenreFormError(getApiErrorMessage(err))
    } finally {
      setGenreSaving(false)
    }
  }

  const onCreativeUpload = async (e) => {
    e.preventDefault()
    const f = creativeFileRef.current?.files?.[0]
    if (!f) {
      setCreativeUploadError('Choose a video file.')
      return
    }
    setCreativeUploading(true)
    setCreativeUploadError(null)
    try {
      await uploadAdCreative(f, { name: creativeName.trim() || undefined })
      setCreativeName('')
      if (creativeFileRef.current) creativeFileRef.current.value = ''
      retryCreatives()
    } catch (err) {
      setCreativeUploadError(getApiErrorMessage(err))
    } finally {
      setCreativeUploading(false)
    }
  }

  const onDeleteCreative = async (id) => {
    if (!window.confirm('Delete this creative from storage? Titles referencing it should be updated.')) return
    setCreativeDeletingId(id)
    setCreativeUploadError(null)
    try {
      await deleteAdCreative(id)
      retryCreatives()
    } catch (err) {
      setCreativeUploadError(getApiErrorMessage(err))
    } finally {
      setCreativeDeletingId(null)
    }
  }

  const exportFullAdConfig = useCallback(() => {
    const payload = {
      tenantPolicy: policy,
      scenarios: adScenarios,
      targetingKeys,
      genreBlacklist,
      creatives: adCreatives.map((c) => ({ id: c.id, name: c.name, mimeType: c.mimeType, createdAt: c.createdAt })),
      exportedAt: new Date().toISOString(),
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `ad-configuration-${new Date().toISOString().slice(0, 10)}.json`
    a.click()
    URL.revokeObjectURL(url)
  }, [adScenarios, targetingKeys, genreBlacklist, adCreatives, policy])

  const onDeleteGenre = async (id) => {
    if (!window.confirm('Remove this genre from the blacklist?')) return
    setGenreDeletingId(id)
    setGenreFormError(null)
    try {
      await deleteGenreBlacklistItem(id)
      if (editingGenreId === id) {
        clearGenreForm()
        setShowGenreForm(false)
      }
      retryGenres()
    } catch (err) {
      setGenreFormError(getApiErrorMessage(err))
    } finally {
      setGenreDeletingId(null)
    }
  }

  const adsEnabled = policy?.adsEnabled !== false
  const genreEnforced = policy?.genreBlacklistEnforced !== false

  return (
    <FeaturePageShell
      eyebrow="Advertisement platform"
      title="Advertising"
      subtitle={H.ads.pageTitle}
      actions={
        <>
          <button type="button" className="secondary-btn" onClick={toggleScenarioForm}>
            {showScenarioForm ? 'Close scenario form' : 'New ad scenario'}
          </button>
          <button
            type="button"
            className="primary-btn"
            onClick={exportFullAdConfig}
            disabled={
              scenariosLoading || keysLoading || genreLoading || creativesLoading || policyLoading
            }
          >
            Download ad setup
            <HintIcon hint={H.ads.downloadSetup} className="field-hint-trigger--inline" />
          </button>
        </>
      }
    >
      <FetchErrorBanner message={combinedError} onRetry={retryAll} />

      {policySaveError ? (
        <div className="dashboard-card" role="alert" style={{ marginBottom: '1rem' }}>
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {policySaveError}
          </p>
        </div>
      ) : null}

      {scenarioFormError && !showScenarioForm ? (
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
            {scenarioFormError}
          </p>
        </div>
      ) : null}

      {tkFormError && !showKeyForm ? (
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
            {tkFormError}
          </p>
        </div>
      ) : null}

      {genreFormError && !showGenreForm ? (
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
            {genreFormError}
          </p>
        </div>
      ) : null}

      <section className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
        <div className="section-header">
          <h2>Custom ad creatives</h2>
        </div>
        <p className="page-subtitle" style={{ marginTop: 0 }}>
          Upload promos and sponsor spots, then attach them on each title.{' '}
          <HintIcon hint={H.ads.creativeFile} />
        </p>
        {creativeUploadError ? (
          <p className="page-subtitle" role="alert" style={{ color: '#fecaca', marginTop: '0.75rem' }}>
            {creativeUploadError}
          </p>
        ) : null}
        <form onSubmit={onCreativeUpload} className="form-section" style={{ marginTop: '1rem' }}>
          <div className="form-grid-2">
            <div className="form-field">
              <FieldLabel htmlFor="ad-creative-name" hint={H.ads.creativeName}>
                Display name
              </FieldLabel>
              <input
                id="ad-creative-name"
                type="text"
                value={creativeName}
                maxLength={STR_MAX}
                onChange={(e) => setCreativeName(e.target.value)}
                placeholder="e.g. Brand promo 15s"
              />
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="ad-creative-file" hint={H.ads.creativeFile}>
                Video file
              </FieldLabel>
              <input id="ad-creative-file" ref={creativeFileRef} type="file" accept="video/*,.mp4" />
            </div>
          </div>
          <div style={{ marginTop: '0.75rem' }}>
            <button type="submit" className="primary-btn" disabled={creativeUploading}>
              {creativeUploading ? 'Uploading…' : 'Upload creative'}
            </button>
          </div>
        </form>
        <div className="table-wrap" style={{ marginTop: '1.25rem' }}>
          <table className="dashboard-table">
            <caption className="sr-only">Uploaded ad creatives</caption>
            <thead>
              <tr>
                <th scope="col">
                  <FieldLabel hint={H.ads.creativeName}>Name</FieldLabel>
                </th>
                <th scope="col">
                  <FieldLabel hint={H.ads.creativeId}>Reference</FieldLabel>
                </th>
                <th scope="col">Type</th>
                <th scope="col">Added</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {creativesLoading ? (
                <tr>
                  <td colSpan={5}>Loading…</td>
                </tr>
              ) : adCreatives.length === 0 ? (
                <tr>
                  <td colSpan={5}>No custom creatives yet.</td>
                </tr>
              ) : (
                adCreatives.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td>
                      <code className="mono-badge" style={{ fontSize: '11px' }}>
                        {c.id}
                      </code>
                    </td>
                    <td>{c.mimeType ?? '—'}</td>
                    <td>{c.createdAt ? new Date(c.createdAt).toLocaleString() : '—'}</td>
                    <td>
                      <button
                        type="button"
                        className="secondary-btn"
                        disabled={creativeDeletingId === c.id}
                        onClick={() => void onDeleteCreative(c.id)}
                      >
                        {creativeDeletingId === c.id ? 'Deleting…' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showScenarioForm ? (
        <section className="dashboard-card" style={{ marginBottom: '1.25rem' }}>
          <div className="section-header">
            <h2>{editingScenarioId ? 'Edit ad scenario' : 'New ad scenario'}</h2>
            <button
              type="button"
              className="secondary-btn"
              onClick={() => {
                clearScenarioForm()
                setShowScenarioForm(false)
              }}
            >
              Cancel
            </button>
          </div>
          <form onSubmit={submitScenario} className="form-section">
            {scenarioFormError ? (
              <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                {scenarioFormError}
              </p>
            ) : null}
            <div className="form-grid-2">
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="ad-sc-title" hint={H.ads.scenarioTitle}>
                  Title
                </FieldLabel>
                <input
                  id="ad-sc-title"
                  type="text"
                  value={scenarioTitle}
                  maxLength={STR_MAX}
                  onChange={(e) => setScenarioTitle(e.target.value)}
                  placeholder="India AVOD · mid-roll heavy"
                  required
                />
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="ad-sc-coverage" hint={H.ads.coverage}>
                  Coverage
                </FieldLabel>
                <input
                  id="ad-sc-coverage"
                  type="text"
                  list="ad-sc-coverage-presets"
                  value={scenarioCoverage}
                  maxLength={STR_MAX}
                  onChange={(e) => setScenarioCoverage(e.target.value)}
                  placeholder="80% of AVOD catalog"
                  required
                />
                <datalist id="ad-sc-coverage-presets">
                  {SCENARIO_COVERAGE_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="ad-sc-behavior" hint={H.ads.behavior}>
                  Behavior
                </FieldLabel>
                <input
                  id="ad-sc-behavior"
                  type="text"
                  list="ad-sc-behavior-presets"
                  value={scenarioBehavior}
                  maxLength={STR_MAX}
                  onChange={(e) => setScenarioBehavior(e.target.value)}
                  placeholder="3 mid-rolls · skip after 5s where allowed"
                  required
                />
                <datalist id="ad-sc-behavior-presets">
                  {SCENARIO_BEHAVIOR_PRESETS.map((p) => (
                    <option key={p} value={p} />
                  ))}
                </datalist>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="ad-sc-status" hint={H.ads.scenarioStatus}>
                  Status
                </FieldLabel>
                <select
                  id="ad-sc-status"
                  value={scenarioStatus}
                  onChange={(e) => setScenarioStatus(e.target.value)}
                >
                  {AD_SCENARIO_STATUS_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>
                      {o.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                <FieldLabel htmlFor="ad-sc-vast" hint={H.ads.vast}>
                  VAST URL template (optional)
                </FieldLabel>
                <textarea
                  id="ad-sc-vast"
                  rows={3}
                  value={scenarioVastTemplate}
                  maxLength={4000}
                  onChange={(e) => setScenarioVastTemplate(e.target.value)}
                  placeholder="https://...?content_id={{contentId}}&offset={{offsetSec}}&break={{breakType}}"
                  className="library-search"
                  style={{ width: '100%', minHeight: '72px', resize: 'vertical' }}
                />
              </div>
            </div>
            <div style={{ marginTop: '0.75rem' }}>
              <button type="submit" className="primary-btn" disabled={scenarioSaving}>
                {scenarioSaving ? 'Saving…' : editingScenarioId ? 'Save scenario' : 'Create scenario'}
              </button>
            </div>
          </form>
        </section>
      ) : null}

      <div className="ad-layout">
        <div className="details-main-stack">
          <section className="dashboard-card">
            <div className="section-header">
              <div>
                <p className="section-eyebrow">Master controls</p>
                <h2>Global ad policy</h2>
              </div>
              <span className={`status-chip ${adsEnabled ? 'active' : ''}`}>
                {policyLoading ? 'Loading…' : adsEnabled ? 'Ads enabled' : 'Ads disabled'}
              </span>
            </div>

            {policyLoading ? (
              <p className="page-subtitle">Loading tenant policy…</p>
            ) : (
              <div className="ad-control-grid">
                <div className="settings-panel">
                  <div className="settings-row">
                    <div>
                      <FieldLabel hint={H.ads.masterSwitch}>Monetization master switch</FieldLabel>
                      <p>Turns off ad delivery from managed experiences when off.</p>
                    </div>
                    <label className="toggle-pill">
                      <input
                        type="checkbox"
                        checked={adsEnabled}
                        disabled={policySaving || !policy}
                        onChange={(e) => void patchPolicy({ adsEnabled: e.target.checked })}
                      />
                      <span>{adsEnabled ? 'Enabled' : 'Disabled'}</span>
                    </label>
                  </div>

                  <div className="settings-row">
                    <div>
                      <FieldLabel hint={H.ads.adServer}>Ad server</FieldLabel>
                      <p>
                        From SSAI config —{' '}
                        <Link to="/monetization/ssai">edit SSAI</Link>
                      </p>
                    </div>
                    <span className="details-badge">
                      {policy?.adServerLabel
                        ? `${policy.adServerLabel} (${policy.adServerStatus})`
                        : 'Not configured'}
                    </span>
                  </div>

                  <div className="settings-row">
                    <div>
                      <FieldLabel hint={H.ads.webPlayback}>Web playback</FieldLabel>
                      <p>Label for operators; included in generated ad break plans.</p>
                    </div>
                    <select
                      className="library-search"
                      style={{ maxWidth: '160px' }}
                      value={policy?.vastVersion ?? 'VAST 4.x'}
                      disabled={policySaving || !policy}
                      onChange={(e) => void patchPolicy({ vastVersion: e.target.value })}
                    >
                      {VAST_VERSION_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="settings-row">
                    <div>
                      <FieldLabel hint={H.ads.defaultScenario}>Default ad scenario</FieldLabel>
                      <p>Auto-linked when creating AVOD or Hybrid titles.</p>
                    </div>
                    <select
                      className="library-search"
                      style={{ maxWidth: '280px' }}
                      value={policy?.defaultScenarioId ?? ''}
                      disabled={policySaving || !policy}
                      onChange={(e) =>
                        void patchPolicy({
                          defaultScenarioId: e.target.value || null,
                        })
                      }
                    >
                      <option value="">None</option>
                      {adScenarios.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} ({s.status})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="dashboard-card sub-card">
                  <div className="section-header">
                    <h2>Default slot behavior</h2>
                  </div>

                  <div className="side-stack">
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={policy?.defaultPreRoll !== false}
                        disabled={policySaving || !policy}
                        onChange={(e) => void patchPolicy({ defaultPreRoll: e.target.checked })}
                      />
                      <FieldLabel hint={H.ads.defaultPreRoll}>Enable Pre-roll</FieldLabel>
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={policy?.defaultMidRoll !== false}
                        disabled={policySaving || !policy}
                        onChange={(e) => void patchPolicy({ defaultMidRoll: e.target.checked })}
                      />
                      <FieldLabel hint={H.ads.defaultMidRoll}>Enable Mid-roll</FieldLabel>
                    </label>
                    <label className="checkbox-row">
                      <input
                        type="checkbox"
                        checked={policy?.defaultPostRoll !== false}
                        disabled={policySaving || !policy}
                        onChange={(e) => void patchPolicy({ defaultPostRoll: e.target.checked })}
                      />
                      <FieldLabel hint={H.ads.defaultPostRoll}>Enable Post-roll</FieldLabel>
                    </label>

                    <div className="form-field">
                      <FieldLabel htmlFor="ad-default-mid-ts" hint={H.ads.midRollTimestamps}>
                        Default mid-roll timestamps
                      </FieldLabel>
                      <input
                        id="ad-default-mid-ts"
                        type="text"
                        value={policy?.defaultMidRollTimestamps ?? ''}
                        disabled={policySaving || !policy}
                        onChange={(e) => setPolicy((p) => (p ? { ...p, defaultMidRollTimestamps: e.target.value } : p))}
                        onBlur={(e) => {
                          const v = e.target.value.trim()
                          if (v && v !== policy?.defaultMidRollTimestamps) {
                            void patchPolicy({ defaultMidRollTimestamps: v })
                          }
                        }}
                      />
                    </div>
                    {policySaving ? (
                      <p className="page-subtitle" style={{ margin: 0 }}>
                        Saving policy…
                      </p>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Genre blacklisting</h2>
              <button type="button" className="secondary-btn" onClick={toggleGenreForm}>
                {showGenreForm ? 'Close form' : 'Add genre'}
              </button>
            </div>

            {showGenreForm ? (
              <form onSubmit={submitGenre} className="form-section" style={{ marginBottom: '1rem' }}>
                {genreFormError ? (
                  <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                    {genreFormError}
                  </p>
                ) : null}
                <div className="form-grid-2">
                  <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                    <FieldLabel htmlFor="bl-genre" hint={H.ads.genre}>
                      Genre
                    </FieldLabel>
                    <input
                      id="bl-genre"
                      type="text"
                      list="genre-blacklist-presets"
                      value={genreName}
                      maxLength={STR_MAX}
                      onChange={(e) => setGenreName(e.target.value)}
                      placeholder="News"
                      required
                    />
                    <datalist id="genre-blacklist-presets">
                      {GENRE_BLACKLIST_PRESETS.map((g) => (
                        <option key={g} value={g} />
                      ))}
                    </datalist>
                  </div>
                </div>
                <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="submit" className="primary-btn" disabled={genreSaving}>
                    {genreSaving ? 'Saving…' : editingGenreId ? 'Save genre' : 'Add to blacklist'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      clearGenreForm()
                      setShowGenreForm(false)
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}

            <div className="tag-cloud" style={{ marginBottom: '1rem' }}>
              {genreLoading ? (
                <span className="page-subtitle">Loading blacklist…</span>
              ) : (
                genreBlacklist.map((item) => (
                  <span key={item.id} className="filter-chip active-chip">
                    {item.genre}
                  </span>
                ))
              )}
            </div>

            <div className="table-wrap" style={{ marginBottom: '1rem' }}>
              <table className="dashboard-table">
                <caption className="sr-only">Genre blacklist entries</caption>
                <thead>
                  <tr>
                    <th scope="col">Genre</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {genreLoading ? (
                    <tr>
                      <td colSpan={2}>Loading…</td>
                    </tr>
                  ) : genreError ? (
                    <tr>
                      <td colSpan={2}>Blacklist could not be loaded.</td>
                    </tr>
                  ) : genreBlacklist.length === 0 ? (
                    <tr>
                      <td colSpan={2}>No blacklisted genres yet.</td>
                    </tr>
                  ) : (
                    genreBlacklist.map((item) => (
                      <tr key={item.id}>
                        <td>{item.genre}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button type="button" className="secondary-btn" onClick={() => startEditGenre(item)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={genreDeletingId === item.id}
                              onClick={() => void onDeleteGenre(item.id)}
                            >
                              {genreDeletingId === item.id ? 'Removing…' : 'Remove'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="settings-panel">
              <div className="settings-row">
                <div>
                  <FieldLabel hint={H.ads.genreBlacklistEnforced}>Policy behavior</FieldLabel>
                  <p>Skip ad cues when content genre matches the blacklist.</p>
                </div>
                <label className="toggle-pill">
                  <input
                    type="checkbox"
                    checked={genreEnforced}
                    disabled={policySaving || !policy}
                    onChange={(e) => void patchPolicy({ genreBlacklistEnforced: e.target.checked })}
                  />
                  <span>{genreEnforced ? 'Enforced' : 'Off'}</span>
                </label>
              </div>
              <div className="settings-row">
                <div>
                  <FieldLabel hint={H.ads.overrideScope}>Override scope</FieldLabel>
                  <p>Tenant-wide blacklist; per-title controls can disable breaks but not bypass blocked genres.</p>
                </div>
                <span className="details-badge">Tenant-wide</span>
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Ad scenarios</h2>
            </div>
            <div className="table-wrap">
              <table className="dashboard-table">
                <caption className="sr-only">Ad scenarios</caption>
                <thead>
                  <tr>
                    <th scope="col">Title</th>
                    <th scope="col">Coverage</th>
                    <th scope="col">Behavior</th>
                    <th scope="col">VAST template</th>
                    <th scope="col">Status</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {scenariosLoading ? (
                    <tr>
                      <td colSpan={6}>Loading…</td>
                    </tr>
                  ) : scenariosError ? (
                    <tr>
                      <td colSpan={6}>Scenarios could not be loaded.</td>
                    </tr>
                  ) : adScenarios.length === 0 ? (
                    <tr>
                      <td colSpan={6}>No ad scenarios yet.</td>
                    </tr>
                  ) : (
                    adScenarios.map((scenario) => (
                      <tr key={scenario.id}>
                        <td>{scenario.title}</td>
                        <td>{scenario.coverage}</td>
                        <td>{scenario.behavior}</td>
                        <td className="mono-badge" style={{ fontSize: '11px', maxWidth: '220px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={scenario.vastEndpointTemplate || ''}>
                          {scenario.vastEndpointTemplate ? 'Yes (hover)' : '—'}
                        </td>
                        <td>
                          <span className="details-badge">{scenario.status}</span>
                        </td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button type="button" className="secondary-btn" onClick={() => startEditScenario(scenario)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={scenarioDeletingId === scenario.id}
                              onClick={() => void onDeleteScenario(scenario.id)}
                            >
                              {scenarioDeletingId === scenario.id ? 'Removing…' : 'Remove'}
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

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Targeting keys</h2>
              <button type="button" className="secondary-btn" onClick={toggleKeyForm}>
                {showKeyForm ? 'Close form' : 'Add key'}
              </button>
            </div>

            <p className="page-subtitle" style={{ marginTop: 0 }}>Names and values your ad products use for targeting.</p>

            {showKeyForm ? (
              <form onSubmit={submitKey} className="form-section" style={{ marginBottom: '1rem' }}>
                {tkFormError ? (
                  <p className="page-subtitle" style={{ color: '#fecaca', margin: '0 0 0.75rem' }}>
                    {tkFormError}
                  </p>
                ) : null}
                <div className="form-grid-2">
                  <div className="form-field">
                    <FieldLabel htmlFor="tk-key" hint={H.ads.targetingKey}>
                      Key
                    </FieldLabel>
                    <input
                      id="tk-key"
                      type="text"
                      value={tkKey}
                      maxLength={STR_MAX}
                      onChange={(e) => setTkKey(e.target.value)}
                      placeholder="content_genre"
                      required
                    />
                  </div>
                  <div className="form-field">
                    <FieldLabel htmlFor="tk-scope" hint={H.ads.targetingScope}>
                      Scope
                    </FieldLabel>
                    <select
                      id="tk-scope"
                      value={tkScope}
                      onChange={(e) => setTkScope(e.target.value)}
                      required
                    >
                      <option value="">Select scope…</option>
                      {TARGETING_SCOPE_OPTIONS.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="form-field" style={{ gridColumn: '1 / -1' }}>
                    <FieldLabel htmlFor="tk-value" hint={H.ads.targetingValue}>
                      Sample value
                    </FieldLabel>
                    <input
                      id="tk-value"
                      type="text"
                      value={tkValue}
                      maxLength={STR_MAX}
                      onChange={(e) => setTkValue(e.target.value)}
                      placeholder="drama"
                      required
                    />
                  </div>
                </div>
                <div style={{ marginTop: '0.75rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <button type="submit" className="primary-btn" disabled={tkSaving}>
                    {tkSaving ? 'Saving…' : editingKeyId ? 'Save key' : 'Add key'}
                  </button>
                  <button
                    type="button"
                    className="secondary-btn"
                    onClick={() => {
                      clearKeyForm()
                      setShowKeyForm(false)
                    }}
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : null}

            <div className="table-wrap">
              <table className="dashboard-table">
                <caption className="sr-only">Targeting keys</caption>
                <thead>
                  <tr>
                    <th scope="col">Key</th>
                    <th scope="col">Sample value</th>
                    <th scope="col">Scope</th>
                    <th scope="col">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {keysLoading ? (
                    <tr>
                      <td colSpan={4}>Loading…</td>
                    </tr>
                  ) : keysError ? (
                    <tr>
                      <td colSpan={4}>Targeting keys could not be loaded.</td>
                    </tr>
                  ) : targetingKeys.length === 0 ? (
                    <tr>
                      <td colSpan={4}>No targeting keys yet.</td>
                    </tr>
                  ) : (
                    targetingKeys.map((item) => (
                      <tr key={item.id}>
                        <td>{item.key}</td>
                        <td>{item.value}</td>
                        <td>{item.scope}</td>
                        <td>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <button type="button" className="secondary-btn" onClick={() => startEditKey(item)}>
                              Edit
                            </button>
                            <button
                              type="button"
                              className="secondary-btn"
                              disabled={tkDeletingId === item.id}
                              onClick={() => void onDeleteKey(item.id)}
                            >
                              {tkDeletingId === item.id ? 'Removing…' : 'Remove'}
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
    </FeaturePageShell>
  )
}
