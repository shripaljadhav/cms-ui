/**
 * Resolve live event id for jobs created via POST .../live-events/:id/vod-conversion.
 * @param {{ liveEventId?: string | null, inputUri?: string | null }} job
 * @returns {string | null}
 */
export function liveEventIdFromPipelineJob(job) {
  if (job?.liveEventId) return job.liveEventId
  const uri = job?.inputUri
  if (typeof uri !== 'string') return null
  const m = /^live-archive:([^/?#\s]+)/.exec(uri.trim())
  return m ? m[1] : null
}
