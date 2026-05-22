import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { getContentAdPlaybackPolicy } from '../../lib/contentApi'
import { resolveVastPreviewMp4 } from '../../lib/adsPreviewApi'
import { H } from '../../lib/fieldHints'

/**
 * Source preview with optional CSAI-style linear ads (pre / mid / post) from the title's ad playback policy.
 * VAST URLs are resolved server-side (avoids browser CORS). Custom promos use presigned URLs from the policy.
 */
export default function PreviewVideoWithAds({ contentId, sourceUrl }) {
  const mainRef = useRef(null)
  const adRef = useRef(null)
  const [adsEnabled, setAdsEnabled] = useState(true)
  const [policy, setPolicy] = useState(null)
  const [policyError, setPolicyError] = useState(null)
  const [policyLoading, setPolicyLoading] = useState(false)
  const [adLayerUrl, setAdLayerUrl] = useState(null)
  const [adLabel, setAdLabel] = useState('')
  const [adStatus, setAdStatus] = useState(null)
  const firedCueIds = useRef(new Set())
  const playingAdRef = useRef(false)
  const resumeAfterAdRef = useRef({ time: 0, shouldPlay: false })

  useEffect(() => {
    if (!contentId || !adsEnabled) {
      setPolicy(null)
      setPolicyError(null)
      setPolicyLoading(false)
      return undefined
    }
    const ac = new AbortController()
    setPolicyLoading(true)
    setPolicyError(null)
    ;(async () => {
      try {
        const p = await getContentAdPlaybackPolicy(contentId, { signal: ac.signal })
        if (ac.signal.aborted) return
        setPolicy(p?.plan ? p : null)
      } catch (e) {
        if (ac.signal.aborted) return
        setPolicy(null)
        setPolicyError(e?.message ?? 'Could not load ad plan')
      } finally {
        if (!ac.signal.aborted) setPolicyLoading(false)
      }
    })()
    return () => ac.abort()
  }, [contentId, adsEnabled])

  const cues = useMemo(() => {
    const list = policy?.plan?.cues
    return Array.isArray(list) ? [...list].sort((a, b) => (a.offsetSec ?? 0) - (b.offsetSec ?? 0)) : []
  }, [policy])

  const resolveCueMediaUrl = useCallback(async (cue) => {
    if (cue.customPlaybackUrl) return { url: cue.customPlaybackUrl, err: null }
    if (cue.vastUrl) {
      const res = await resolveVastPreviewMp4(cue.vastUrl)
      if (res?.url) return { url: res.url, err: null }
      return { url: null, err: res?.error ?? 'VAST did not return an MP4' }
    }
    return { url: null, err: 'No VAST or custom creative for this cue' }
  }, [])

  const finishAdSlot = useCallback(() => {
    playingAdRef.current = false
    setAdLayerUrl(null)
    setAdLabel('')
    setAdStatus(null)
    const main = mainRef.current
    const { time, shouldPlay } = resumeAfterAdRef.current
    resumeAfterAdRef.current = { time: 0, shouldPlay: false }
    if (main) {
      main.currentTime = time
      if (shouldPlay) void main.play().catch(() => {})
    }
  }, [])

  const playCue = useCallback(
    async (cue) => {
      if (!cue?.id || firedCueIds.current.has(cue.id) || playingAdRef.current) return
      const main = mainRef.current
      if (!main) return
      playingAdRef.current = true
      const wasPlaying = !main.paused
      const t = main.currentTime
      let resumeTime = t
      if (cue.type === 'preroll') resumeTime = 0
      else if (cue.type === 'midroll' && Number.isFinite(Number(cue.offsetSec))) {
        resumeTime = Math.max(t, Number(cue.offsetSec)) + 0.25
      } else if (cue.type === 'postroll' && Number.isFinite(main.duration)) {
        resumeTime = Math.max(0, main.duration - 0.01)
      }
      resumeAfterAdRef.current = { time: resumeTime, shouldPlay: wasPlaying }
      main.pause()
      setAdStatus('Loading ad…')
      setAdLabel(`${cue.type ?? 'ad'} · ${Math.round(cue.offsetSec ?? 0)}s`)
      const { url, err } = await resolveCueMediaUrl(cue)
      if (!url) {
        setAdStatus(err ?? 'Ad unavailable')
        playingAdRef.current = false
        setTimeout(() => {
          setAdStatus(null)
          const m = mainRef.current
          if (m) {
            m.currentTime = resumeTime
            if (wasPlaying) void m.play().catch(() => {})
          }
        }, 1600)
        return
      }
      firedCueIds.current.add(cue.id)
      setAdStatus(null)
      setAdLayerUrl(url)
    },
    [resolveCueMediaUrl],
  )

  useEffect(() => {
    const adEl = adRef.current
    if (!adEl || !adLayerUrl) return undefined
    const onEnded = () => finishAdSlot()
    const onError = () => finishAdSlot()
    adEl.addEventListener('ended', onEnded)
    adEl.addEventListener('error', onError)
    void adEl.play().catch(() => finishAdSlot())
    return () => {
      adEl.removeEventListener('ended', onEnded)
      adEl.removeEventListener('error', onError)
    }
  }, [adLayerUrl, finishAdSlot])

  const onMainPlay = useCallback(() => {
    if (!adsEnabled || !cues.length || playingAdRef.current) return
    const main = mainRef.current
    if (!main) return
    const pr = cues.find((c) => c.type === 'preroll')
    if (pr && !firedCueIds.current.has(pr.id) && main.currentTime < 0.05) {
      void playCue(pr)
    }
  }, [adsEnabled, cues, playCue])

  const onMainTimeUpdate = useCallback(() => {
    if (!adsEnabled || !cues.length || playingAdRef.current) return
    const main = mainRef.current
    if (!main) return
    const t = main.currentTime
    for (const cue of cues) {
      if (cue.type !== 'midroll' || firedCueIds.current.has(cue.id)) continue
      const off = Number(cue.offsetSec)
      if (!Number.isFinite(off)) continue
      if (t >= off && t < off + 0.75) {
        void playCue(cue)
        break
      }
    }
  }, [adsEnabled, cues, playCue])

  const onMainEnded = useCallback(() => {
    if (!adsEnabled || !cues.length || playingAdRef.current) return
    const post = cues.find((c) => c.type === 'postroll' && !firedCueIds.current.has(c.id))
    if (post) void playCue(post)
  }, [adsEnabled, cues, playCue])

  useEffect(() => {
    firedCueIds.current = new Set()
    setAdLayerUrl(null)
    setAdStatus(null)
  }, [contentId, sourceUrl, adsEnabled])

  if (!sourceUrl) return null

  if (!adsEnabled) {
    return (
      <video
        className="library-preview-video details-source-video"
        key={sourceUrl}
        src={sourceUrl}
        controls
        playsInline
      />
    )
  }

  const hasCues = cues.length > 0

  return (
    <div className="preview-video-with-ads">
      <div className="preview-ads-toolbar">
        <label className="preview-ads-toggle" title={H.preview.simulateAds}>
          <input type="checkbox" checked={adsEnabled} onChange={(e) => setAdsEnabled(e.target.checked)} />
          <span>
            <strong>Simulate ads in this preview</strong> — uses this title&apos;s ad policy (VAST → first linear MP4
            via server, or your uploaded promo MP4s).
          </span>
        </label>
        {policyLoading ? <span className="preview-ads-meta">Loading ad policy…</span> : null}
        {policyError ? <span className="preview-ads-meta preview-ads-warn">{policyError}</span> : null}
        {!policyLoading && !policyError && !hasCues ? (
          <span className="preview-ads-meta">
            No ad cues yet. On the title: set pre/mid/post under <strong>Monetization &amp; ads</strong>, pick an{' '}
            <strong>Ad scenario</strong>, save, then play here.
          </span>
        ) : null}
        {!policyLoading && hasCues ? <span className="preview-ads-meta">{cues.length} cue(s) will run in order.</span> : null}
      </div>

      <div className="preview-stack">
        <video
          ref={mainRef}
          className="library-preview-video details-source-video"
          key={sourceUrl}
          src={sourceUrl}
          controls
          playsInline
          onPlay={onMainPlay}
          onTimeUpdate={onMainTimeUpdate}
          onEnded={onMainEnded}
        />
        {adLayerUrl ? (
          <div className="preview-ad-layer" role="dialog" aria-label="Advertisement preview">
            <div className="preview-ad-layer-inner">
              {adLabel ? <p className="preview-ad-label">{adLabel}</p> : null}
              <video ref={adRef} className="preview-ad-video" key={adLayerUrl} src={adLayerUrl} playsInline controls />
            </div>
          </div>
        ) : null}
        {adStatus ? (
          <div className="preview-ad-status" role="status">
            {adStatus}
          </div>
        ) : null}
      </div>
    </div>
  )
}
