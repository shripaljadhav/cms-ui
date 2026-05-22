import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { getApiErrorMessage } from '../../lib/api'
import { listLiveEvents } from '../../lib/distributionApi'
import { createPipelineJobForContent } from '../../lib/pipelineApi'
import FieldLabel from '../common/FieldLabel'
import { H } from '../../lib/fieldHints'

/**
 * Queue a `live_vod` pipeline job for a catalog title (needs `pipeline_write`).
 */
export default function LiveVodQueueControls({
  contentId,
  onQueued,
  buttonVariant = 'primary',
  disabled = false,
}) {
  const [events, setEvents] = useState([])
  const [eventsLoading, setEventsLoading] = useState(false)
  const [eventsListHint, setEventsListHint] = useState(null)
  const [liveVodEventId, setLiveVodEventId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [err, setErr] = useState(null)
  const [success, setSuccess] = useState(null)

  useEffect(() => {
    setLiveVodEventId('')
    setErr(null)
    setSuccess(null)
    setEventsListHint(null)
  }, [contentId])

  useEffect(() => {
    if (!contentId) return
    const ac = new AbortController()
    setEventsLoading(true)
    setEventsListHint(null)
    listLiveEvents({ signal: ac.signal })
      .then((rows) => {
        if (ac.signal.aborted) return
        setEvents(Array.isArray(rows) ? rows : [])
        setEventsListHint(null)
      })
      .catch((e) => {
        if (ac.signal.aborted) return
        setEvents([])
        setEventsListHint(
          e?.status === 403
            ? 'No permission to list live events — paste a live event id if your role allows pipeline queueing.'
            : 'Could not load the live event list — you can still paste an event id below.',
        )
      })
      .finally(() => {
        if (!ac.signal.aborted) setEventsLoading(false)
      })
    return () => ac.abort()
  }, [contentId])

  const queue = useCallback(async () => {
    const ev = liveVodEventId.trim()
    if (!contentId) return
    if (!ev) {
      setErr('Choose a live event from the list or paste its id.')
      return
    }
    setSubmitting(true)
    setErr(null)
    setSuccess(null)
    try {
      const job = await createPipelineJobForContent(contentId, { type: 'live_vod', liveEventId: ev })
      if (job?.id) setSuccess({ jobId: job.id, eventId: ev })
      setLiveVodEventId('')
      await onQueued?.()
    } catch (e) {
      setErr(getApiErrorMessage(e))
    } finally {
      setSubmitting(false)
    }
  }, [contentId, liveVodEventId, onQueued])

  const inList = events.some((e) => e.id === liveVodEventId)
  const btnClass = buttonVariant === 'secondary' ? 'secondary-btn' : 'primary-btn'

  if (!contentId) return null

  return (
    <>
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 12,
          alignItems: 'flex-end',
          marginBottom: 16,
          paddingBottom: 16,
          borderBottom: '1px solid rgba(255,255,255,0.08)',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 220 }}>
          <FieldLabel hint={H.liveVod.liveEvent}>Live event</FieldLabel>
          <select
            value={inList ? liveVodEventId : ''}
            onChange={(e) => setLiveVodEventId(e.target.value)}
            disabled={eventsLoading || submitting || disabled}
          >
            <option value="">{eventsLoading ? 'Loading events…' : 'Select from list…'}</option>
            {events.map((ev) => (
              <option key={ev.id} value={ev.id}>
                {(ev.title ?? ev.id).slice(0, 72)}
                {ev.status ? ` (${ev.status})` : ''}
              </option>
            ))}
          </select>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, minWidth: 200 }}>
          <FieldLabel hint={H.liveVod.eventIdPaste}>Or paste event id</FieldLabel>
          <input
            value={liveVodEventId}
            onChange={(e) => setLiveVodEventId(e.target.value)}
            placeholder="From URL or ops"
            autoComplete="off"
            disabled={submitting || disabled}
          />
        </div>
        <button
          type="button"
          className={btnClass}
          disabled={submitting || disabled}
          onClick={() => void queue()}
        >
          {submitting ? 'Queueing…' : 'Queue live_vod job'}
        </button>
      </div>
      {eventsListHint ? (
        <p className="page-subtitle" style={{ color: 'rgba(148, 163, 184, 0.95)', marginTop: -8, marginBottom: 12 }}>
          {eventsListHint}
        </p>
      ) : null}
      {err ? (
        <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginBottom: 8 }}>
          {err}
        </p>
      ) : null}
      {success ? (
        <p className="page-subtitle" style={{ marginBottom: 12 }}>
          Queued <code className="mono-badge">{success.jobId}</code>.{' '}
          <Link className="text-action" to={`/distribution/live-events/${success.eventId}`}>
            Open live event
          </Link>
        </p>
      ) : null}
    </>
  )
}
