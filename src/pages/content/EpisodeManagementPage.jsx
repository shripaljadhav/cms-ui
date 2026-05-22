import { useCallback, useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import {
  createEpisode,
  createSeason,
  getContentById,
  listSeasons,
  updateEpisode,
} from '../../lib/contentApi'
import FieldLabel from '../../components/common/FieldLabel'
import { H } from '../../lib/fieldHints'

function EpisodesUnavailable({ content }) {
  const navigate = useNavigate()
  return (
    <div className="episode-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Series management</p>
            <h2 className="page-title">Episode Management</h2>
            <p className="page-subtitle">
              {content.title} is not configured as episodic content. Enable “has episodes” on the content record or
              choose a Series-type title.
            </p>
          </div>
          <div className="page-header-actions">
            <button type="button" className="secondary-btn" onClick={() => navigate(`/content/${content.id}`)}>
              Open Content
            </button>
            <button type="button" className="primary-btn" onClick={() => navigate('/content')}>
              Back to Library
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

function EpisodeNotFound() {
  const navigate = useNavigate()
  return (
    <div className="episode-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Series management</p>
            <h2 className="page-title">Content not found</h2>
            <p className="page-subtitle">We couldn&apos;t find this title in your library.</p>
          </div>
          <div className="page-header-actions">
            <button type="button" className="primary-btn" onClick={() => navigate('/content')}>
              Return to Library
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

function isEpisodicContent(content) {
  if (!content) return false
  if (content.hasEpisodes) return true
  const t = String(content.type ?? '').toLowerCase()
  return /series|episode|short-form|ugc/.test(t)
}

export default function EpisodeManagementPage() {
  const navigate = useNavigate()
  const { id } = useParams()
  const [content, setContent] = useState(null)
  const [seasons, setSeasons] = useState([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [seasonsLoadError, setSeasonsLoadError] = useState(null)
  const [error, setError] = useState(null)
  const [selectedSeasonId, setSelectedSeasonId] = useState('')
  const [busy, setBusy] = useState(false)

  const [newSeasonName, setNewSeasonName] = useState('New season')
  const [newSeasonNo, setNewSeasonNo] = useState(1)
  const [epNo, setEpNo] = useState('1')
  const [epTitle, setEpTitle] = useState('Episode')
  const [epDuration, setEpDuration] = useState('00:42:00')

  const load = useCallback(async (signal) => {
    setLoadError(null)
    setSeasonsLoadError(null)
    setError(null)
    setLoading(true)
    try {
      const row = await getContentById(id, { signal })
      if (signal?.aborted) return
      setContent(row)
      if (!row) {
        setSeasons([])
        return
      }
      try {
        const s = await listSeasons(id, { signal })
        if (signal?.aborted) return
        const list = Array.isArray(s) ? s : []
        setSeasons(list)
        setSelectedSeasonId((prev) => prev || list[0]?.id || '')
      } catch (se) {
        if (se?.name === 'AbortError') return
        setSeasons([])
        setSeasonsLoadError(getApiErrorMessage(se))
      }
    } catch (e) {
      if (e?.name === 'AbortError') return
      setContent(null)
      setSeasons([])
      if (e?.status === 404) {
        setLoadError(null)
      } else {
        setLoadError(getApiErrorMessage(e))
      }
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [id])

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  const selectedSeason = useMemo(() => {
    return seasons.find((s) => s.id === selectedSeasonId) ?? seasons[0]
  }, [seasons, selectedSeasonId])

  const episodes = useMemo(() => {
    if (!selectedSeason?.episodes) return []
    return Array.isArray(selectedSeason.episodes) ? selectedSeason.episodes : []
  }, [selectedSeason])

  const onAddSeason = async () => {
    if (!id) return
    setBusy(true)
    setError(null)
    try {
      const created = await createSeason(id, { name: newSeasonName, seasonNo: Number(newSeasonNo) || 1 })
      await load(undefined)
      setSelectedSeasonId(created.id)
      setNewSeasonNo((n) => Number(n) + 1)
    } catch (e) {
      setError(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const onAddEpisode = async () => {
    if (!id || !selectedSeason?.id) return
    setBusy(true)
    setError(null)
    try {
      await createEpisode(id, {
        seasonId: selectedSeason.id,
        episodeNo: epNo,
        title: epTitle,
        duration: epDuration,
      })
      await load(undefined)
    } catch (e) {
      setError(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  const bumpEpisodeStatus = async (episodeId, status) => {
    if (!id) return
    setBusy(true)
    try {
      await updateEpisode(id, episodeId, { status })
      await load(undefined)
    } catch (e) {
      setError(getApiErrorMessage(e))
    } finally {
      setBusy(false)
    }
  }

  if (loading) {
    return (
      <div className="episode-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Series management</p>
              <h2 className="page-title">Loading…</h2>
              <p className="page-subtitle">Loading this series and its seasons…</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="episode-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Series management</p>
              <h2 className="page-title">Could not load content</h2>
              <p className="page-subtitle" role="alert" style={{ color: '#fecaca' }}>
                {loadError}
              </p>
            </div>
            <div className="page-header-actions">
              <button type="button" className="primary-btn" onClick={() => void load(undefined)}>
                Retry
              </button>
              <button type="button" className="secondary-btn" onClick={() => navigate('/content')}>
                Back to Library
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (!content) {
    return <EpisodeNotFound />
  }

  if (!isEpisodicContent(content) && seasons.length === 0) {
    return <EpisodesUnavailable content={content} />
  }

  return (
    <div className="episode-page">
      {error ? (
        <p className="page-subtitle" role="alert" style={{ color: '#f87171', padding: '0 1rem' }}>
          {error}
        </p>
      ) : null}
      {seasonsLoadError ? (
        <p className="page-subtitle" role="alert" style={{ color: '#fbbf24', padding: '0 1rem' }}>
          Seasons could not be loaded: {seasonsLoadError}
          <button type="button" className="text-action" style={{ marginLeft: '0.75rem' }} onClick={() => void load(undefined)}>
            Retry
          </button>
        </p>
      ) : null}

      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Series management</p>
            <h2 className="page-title">Episode Management</h2>
            <p className="page-subtitle">
              Seasons and episodes for {content.seriesTitle ?? content.title}, loaded from your catalog.
            </p>
          </div>

          <div className="page-header-actions">
            <button type="button" className="secondary-btn" onClick={() => navigate(`/content/${content.id}`)}>
              Open Metadata
            </button>
            <button
              type="button"
              className="primary-btn"
              onClick={() => navigate(`/content/${content.id}/processing`)}
            >
              Open Processing
            </button>
          </div>
        </div>
      </section>

      <div className="episode-layout">
        <aside className="episode-sidebar">
          <section className="dashboard-card">
            <div className="section-header">
              <h2>Seasons</h2>
            </div>

            <div className="season-list">
              {seasons.length === 0 ? (
                <p className="page-subtitle">No seasons yet — add one below.</p>
              ) : (
                seasons.map((season) => (
                  <button
                    type="button"
                    key={season.id}
                    className={`season-card season-card-button ${
                      selectedSeason?.id === season.id ? 'active-season' : ''
                    }`}
                    onClick={() => setSelectedSeasonId(season.id)}
                  >
                    <div>
                      <h4>{season.name}</h4>
                      <p>{season.episodes?.length ?? season.episodesCount ?? 0} episodes</p>
                    </div>
                    <span className={`status-chip ${String(season.status ?? 'draft').toLowerCase()}`}>
                      {season.status ?? 'draft'}
                    </span>
                  </button>
                ))
              )}
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Add season</h2>
            </div>
            <div className="side-stack">
              <div className="form-field">
                <FieldLabel htmlFor="sn" hint={H.episodes.seasonName}>Name</FieldLabel>
                <input id="sn" value={newSeasonName} onChange={(e) => setNewSeasonName(e.target.value)} />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="sno" hint={H.episodes.seasonNumber}>Season #</FieldLabel>
                <input
                  id="sno"
                  type="number"
                  min={1}
                  value={newSeasonNo}
                  onChange={(e) => setNewSeasonNo(Number(e.target.value))}
                />
              </div>
              <button type="button" className="primary-btn full-width" disabled={busy} onClick={() => void onAddSeason()}>
                {busy ? 'Saving…' : 'Create season'}
              </button>
            </div>
          </section>
        </aside>

        <div className="episode-main">
          <section className="dashboard-card">
            <div className="section-header">
              <div>
                <p className="section-eyebrow">Selected season</p>
                <h2>{selectedSeason ? `${selectedSeason.name} — Episodes` : 'Select a season'}</h2>
              </div>
            </div>

            {selectedSeason ? (
              <div className="form-grid-2" style={{ marginBottom: '1rem' }}>
                <div className="form-field">
                  <FieldLabel hint={H.episodes.episodeNumber}>Episode #</FieldLabel>
                  <input value={epNo} onChange={(e) => setEpNo(e.target.value)} />
                </div>
                <div className="form-field">
                  <FieldLabel hint={H.episodes.episodeTitle}>Title</FieldLabel>
                  <input value={epTitle} onChange={(e) => setEpTitle(e.target.value)} />
                </div>
                <div className="form-field">
                  <FieldLabel hint={H.episodes.duration}>Duration</FieldLabel>
                  <input value={epDuration} onChange={(e) => setEpDuration(e.target.value)} placeholder="00:42:00" />
                </div>
                <div className="form-field" style={{ alignSelf: 'end' }}>
                  <button type="button" className="primary-btn" disabled={busy} onClick={() => void onAddEpisode()}>
                    Add episode
                  </button>
                </div>
              </div>
            ) : null}

            <div className="table-wrap">
              <table className="dashboard-table episode-table">
                <thead>
                  <tr>
                    <th>Episode</th>
                    <th>Title</th>
                    <th>Duration</th>
                    <th>Status</th>
                    <th>Processing</th>
                    <th>Release</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedSeason && episodes.length === 0 ? (
                    <tr>
                      <td colSpan={7}>
                        No episodes in this season yet.
                      </td>
                    </tr>
                  ) : (
                    episodes.map((item) => (
                      <tr key={item.id}>
                        <td>{item.episodeNo}</td>
                        <td>
                          <div className="episode-title-wrap">
                            <div className="episode-thumb" />
                            <div>
                              <h4 className="content-title">{item.title}</h4>
                              <p className="content-id">{item.id}</p>
                            </div>
                          </div>
                        </td>
                        <td>{item.duration}</td>
                        <td>
                          <span className={`status-chip ${String(item.status ?? 'draft').toLowerCase()}`}>
                            {item.status}
                          </span>
                        </td>
                        <td>
                          <span className="details-badge">{item.processing ?? '—'}</span>
                        </td>
                        <td>{item.releaseDate ?? '—'}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className="text-action"
                              disabled={busy}
                              onClick={() => void bumpEpisodeStatus(item.id, 'Active')}
                            >
                              Mark active
                            </button>
                            <button
                              type="button"
                              className="text-action"
                              disabled={busy}
                              onClick={() => void bumpEpisodeStatus(item.id, 'draft')}
                            >
                              Draft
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
