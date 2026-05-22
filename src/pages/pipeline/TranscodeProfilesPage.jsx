import { useCallback, useEffect, useState } from 'react'
import FeaturePageShell from '../../components/common/FeaturePageShell'
import { getApiErrorMessage } from '../../lib/api'
import { listTranscodeProfiles } from '../../lib/pipelineApi'

export default function TranscodeProfilesPage() {
  const [profiles, setProfiles] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const load = useCallback(async (signal) => {
    setError(null)
    setLoading(true)
    try {
      const rows = await listTranscodeProfiles({ signal })
      if (signal?.aborted) return
      setProfiles(Array.isArray(rows) ? rows : [])
    } catch (err) {
      if (err?.name === 'AbortError') return
      setProfiles([])
      setError(getApiErrorMessage(err))
    } finally {
      if (!signal?.aborted) setLoading(false)
    }
  }, [])

  useEffect(() => {
    const ac = new AbortController()
    load(ac.signal)
    return () => ac.abort()
  }, [load])

  return (
    <FeaturePageShell
      eyebrow="Media pipeline"
      title="Transcode profiles"
      subtitle="Quality levels and formats used when titles are prepared for playback."
      actions={null}
    >
      {error ? (
        <div
          role="alert"
          aria-live="assertive"
          className="dashboard-card"
          style={{
            marginBottom: '1rem',
            borderColor: 'rgba(248, 113, 113, 0.35)',
            background: 'rgba(127, 29, 29, 0.2)',
          }}
        >
          <p className="page-subtitle" style={{ color: '#fecaca', margin: 0 }}>
            {error}
          </p>
          <button type="button" className="secondary-btn" style={{ marginTop: '0.75rem' }} onClick={() => load(undefined)}>
            Retry
          </button>
        </div>
      ) : null}

      <div className="dashboard-card">
        <div className="section-header">
          <h2>Profiles</h2>
        </div>
        <div className="table-wrap">
          <table className="dashboard-table">
            <caption className="sr-only">Transcode profiles</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Codec</th>
                <th scope="col">Resolution</th>
                <th scope="col">Bitrate</th>
                <th scope="col">Format</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6}>Loading…</td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={6}>Profiles could not be loaded.</td>
                </tr>
              ) : profiles.length === 0 ? (
                <tr>
                  <td colSpan={6}>No transcode profiles yet. Your platform team can add them in system setup.</td>
                </tr>
              ) : (
                profiles.map((row) => (
                  <tr key={row.id}>
                    <td>{row.name}</td>
                    <td>{row.codec}</td>
                    <td>{row.resolution}</td>
                    <td>{row.bitrate}</td>
                    <td>{row.format}</td>
                    <td>
                      <span className={`status-chip ${String(row.status ?? '').toLowerCase()}`}>{row.status}</span>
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
