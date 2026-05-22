import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { apiGet, getApiErrorMessage } from '../../lib/api'
import { CLASSIFICATION_TIERS, isIndiaCatalogRegion } from '../../lib/indiaCatalog'
import {
  getContentAdPlaybackPolicy,
  getContentAssetUrl,
  getContentById,
  getTenantKey,
  updateContentById,
  uploadContentImageAsset,
  uploadContentSource,
  upsertContentClassification,
} from '../../lib/contentApi'
import {
  UPLOAD_IMAGE_LIMIT_LABEL,
  UPLOAD_MAX_IMAGE_BYTES,
  UPLOAD_MAX_SOURCE_VIDEO_BYTES,
  UPLOAD_SOURCE_VIDEO_LIMIT_LABEL,
} from '../../lib/uploadLimits'
import { listAdCreatives, listAdScenarios, listPlans } from '../../lib/monetizationApi'
import { fetchPlaybackDecision } from '../../lib/distributionApi'
import { liveEventIdFromPipelineJob } from '../../lib/pipelineJobLinks'
import FieldLabel from '../../components/common/FieldLabel'
import PreviewVideoWithAds from '../../components/content/PreviewVideoWithAds'
import LiveVodQueueControls from '../../components/pipeline/LiveVodQueueControls'
import { H } from '../../lib/fieldHints'
import { listPipelineJobs, retryFailedPipelineJobsForContent, retryPipelineJob } from '../../lib/pipelineApi'

/** Aligned with Create content wizard + legacy seed values */
const CONTENT_TYPE_OPTIONS = [
  'Movie',
  'Series',
  'Episode',
  'UGC Video',
  'Short-form Drama',
  'Premium Series',
  'Premium Film',
  'UGC',
  'Sports Replay',
]

function latestJobOfType(jobs, type) {
  const matches = (jobs || []).filter((j) => j.type === type)
  if (matches.length === 0) return null
  return matches.reduce((a, b) => {
    const ta = new Date(a.updatedAt ?? a.createdAt ?? 0).getTime()
    const tb = new Date(b.updatedAt ?? b.createdAt ?? 0).getTime()
    return tb >= ta ? b : a
  })
}

function jobStatusLabel(status) {
  switch (status) {
    case 'succeeded':
      return 'Completed'
    case 'failed':
      return 'Failed'
    case 'running':
      return 'Processing'
    case 'queued':
      return 'Queued'
    default:
      return status ? String(status) : 'Pending'
  }
}

function aggregateStatusFromJobs(jobs) {
  const chain = ['ingest', 'transcode', 'package', 'qc']
  const states = chain.map((t) => latestJobOfType(jobs, t)?.status)
  if (states.every((s) => !s)) return null
  if (states.some((s) => s === 'failed')) return 'Failed'
  if (states.every((s) => s === 'succeeded')) return 'Complete'
  const missingStep = states.some((s) => !s)
  if (missingStep || states.some((s) => s === 'running' || s === 'queued')) return 'In progress'
  return '—'
}

/** Prefer live pipeline jobs when present; else use `content.processing.steps` (e.g. seeded titles). */
function processingViewModel(content, pipelineJobs = []) {
  const p = content?.processing && typeof content.processing === 'object' ? content.processing : null
  const steps = Array.isArray(p?.steps) ? p.steps : []
  const jobs = Array.isArray(pipelineJobs) ? pipelineJobs : []
  const useJobs = jobs.length > 0

  if (useJobs) {
    const ingest = latestJobOfType(jobs, 'ingest')
    const transcode = latestJobOfType(jobs, 'transcode')
    const pkg = latestJobOfType(jobs, 'package')
    const qc = latestJobOfType(jobs, 'qc')
    const primaryJob = transcode ?? ingest ?? jobs[0]
    const failed = jobs.some((j) => j.status === 'failed')
    const manifest = content?.outputManifest
    return {
      steps,
      sourceStatus: jobStatusLabel(ingest?.status),
      transcodeStatus: jobStatusLabel(transcode?.status),
      packageStatus: jobStatusLabel(pkg?.status),
      drmStatus: jobStatusLabel(qc?.status),
      pipelineStatus: aggregateStatusFromJobs(jobs) ?? '—',
      jobId: primaryJob?.id ?? '—',
      streamingOutput:
        manifest != null && String(manifest).trim()
          ? 'HLS manifest ready'
          : p?.streamingOutput ?? '—',
      retryAvailable: failed ? 'Yes' : p?.retryAvailable ?? 'No',
    }
  }

  return {
    steps,
    sourceStatus: steps[0]?.status ?? 'Pending',
    transcodeStatus: steps[2]?.status ?? 'Pending',
    packageStatus: steps[3]?.status ?? 'Pending',
    drmStatus: steps[5]?.status ?? 'Pending',
    pipelineStatus: p?.pipelineStatus ?? '—',
    jobId: p?.jobId ?? '—',
    streamingOutput: p?.streamingOutput ?? '—',
    retryAvailable: p?.retryAvailable ?? '—',
  }
}

/** ISO or date-only string → `YYYY-MM-DD` for `<input type="date">` */
function normalizeDateInput(isoOrDate) {
  if (isoOrDate == null || isoOrDate === '') return ''
  const s = String(isoOrDate).trim()
  if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s
  if (s.includes('T')) {
    const d = s.split('T')[0]
    return /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : ''
  }
  const head = s.slice(0, 10)
  return /^\d{4}-\d{2}-\d{2}$/.test(head) ? head : ''
}

function formatDateTime(iso) {
  if (!iso) return '—'
  try {
    const d = new Date(iso)
    if (Number.isNaN(d.getTime())) return String(iso)
    return d.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
  } catch {
    return String(iso)
  }
}

function stringOptionsWithCurrent(baseList, current) {
  const c = current == null ? '' : String(current)
  if (!c) return baseList
  if (baseList.includes(c)) return baseList
  return [c, ...baseList]
}

function objectOptionsWithCurrent(list, current) {
  const c = current == null ? '' : String(current)
  if (!c) return list
  if (list.some((x) => x.value === c)) return list
  return [{ value: c, label: c }, ...list]
}

const GENRE_CHOICES = [
  'General',
  'Drama',
  'Romance',
  'Comedy',
  'Action',
  'Sports',
  'Documentary',
  'Lifestyle',
  'Other',
]

const LANGUAGE_CHOICES = [
  'English',
  'Hindi',
  'Marathi',
  'Tamil',
  'Telugu',
  'Kannada',
  'Malayalam',
  'Bengali',
  'Other',
]

const REGION_CHOICES = ['Global', 'India', 'IN', 'SEA', 'US', 'UK', 'EU', 'Other']

const AGE_RATING_CHOICES = ['U', 'U/A 7+', 'U/A 13+', 'U/A 16+', 'A']

const PUBLISHING_STATUS_CHOICES = [
  { value: 'draft', label: 'Draft' },
  { value: 'Published', label: 'Published' },
  { value: 'Ready for Review', label: 'Ready for Review' },
  { value: 'Scheduled', label: 'Scheduled' },
]

const VISIBILITY_CHOICES = [
  { value: 'private', label: 'Private' },
  { value: 'Visible to all eligible users', label: 'Visible to all eligible users' },
  { value: 'Hidden', label: 'Hidden' },
  { value: 'Internal preview only', label: 'Internal preview only' },
]

const EMPTY_CONTENT_FORM = {
  title: '',
  description: '',
  type: '',
  genre: '',
  language: '',
  region: '',
  releaseDate: '',
  ageRating: '',
  monetization: '',
  accessType: 'Subscription Only',
  tvodRentalPrice: '',
  tvodPurchasePrice: '',
  publishingStatus: '',
  visibility: '',
  tags: '',
  adPreRoll: false,
  adMidRoll: false,
  adPostRoll: false,
  adTimestamps: '',
  adScenarioId: '',
  adBindPreroll: '',
  adBindMidroll: '',
  adBindPostroll: '',
}

function defaultAccessTypeFromContent(content) {
  if (!content) return 'Subscription Only'
  if (content.accessType) return content.accessType
  const m = content.monetization
  if (m === 'TVOD') return 'Purchase'
  if (m === 'AVOD') return 'Free'
  return 'Subscription Only'
}

function formatAdCueOffsetSec(sec) {
  if (sec == null || !Number.isFinite(sec)) return '—'
  if (sec < 60) return `${Math.round(sec)}s`
  const m = Math.floor(sec / 60)
  const s = Math.round(sec % 60)
  return s ? `${m}m ${s}s` : `${m}m`
}

function adCueDeliveryLabel(cue) {
  if (cue?.customPlaybackUrl || cue?.customCreativeId) return 'Promo video'
  if (cue?.vastUrl) return 'Ad server'
  return '—'
}

function DetailNotFound() {
  const navigate = useNavigate()

  return (
    <div className="content-details-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Title details</p>
            <h2 className="page-title">Content not found</h2>
            <p className="page-subtitle">
              This title is not in your current catalog. Check the link, confirm you are in the right organization, or
              return to the library.
            </p>
          </div>

          <div className="page-header-actions">
            <button className="primary-btn" onClick={() => navigate('/content')}>
              Return to Library
            </button>
          </div>
        </div>
      </section>
    </div>
  )
}

export default function ContentDetailsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { id } = useParams()
  const [content, setContent] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState(null)
  const [saveError, setSaveError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [classificationTier, setClassificationTier] = useState('U')
  const [savingClass, setSavingClass] = useState(false)

  const sourceFileInputRef = useRef(null)
  const posterInputRef = useRef(null)
  const bannerInputRef = useRef(null)
  const thumbInputRef = useRef(null)
  const [assetUrls, setAssetUrls] = useState({
    poster: null,
    banner: null,
    thumbnail: null,
    source: null,
  })
  const [uploadingImageKind, setUploadingImageKind] = useState(null)
  const [uploadingSource, setUploadingSource] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)
  const [pickedSourceFile, setPickedSourceFile] = useState(null)

  const [pipelineJobs, setPipelineJobs] = useState([])
  const [jobsLoading, setJobsLoading] = useState(false)
  const [jobsRetrying, setJobsRetrying] = useState(false)
  const [publishingCatalog, setPublishingCatalog] = useState(false)

  const [cdnProviders, setCdnProviders] = useState([])
  const [cdnOverrideId, setCdnOverrideId] = useState('')
  const [cdnSaving, setCdnSaving] = useState(false)

  const [pbCountry, setPbCountry] = useState('IN')
  const [pbVpn, setPbVpn] = useState(false)
  const [pbDeviceType, setPbDeviceType] = useState('')
  const [pbUserTier, setPbUserTier] = useState('')
  const [pbPlan, setPbPlan] = useState('')
  const [subscriptionPlans, setSubscriptionPlans] = useState([])
  const [pbParental, setPbParental] = useState('omit')
  const [playbackDecision, setPlaybackDecision] = useState(null)
  const [playbackLoading, setPlaybackLoading] = useState(false)
  const [playbackError, setPlaybackError] = useState(null)
  const [playbackJsonCopied, setPlaybackJsonCopied] = useState(false)

  const [adScenarios, setAdScenarios] = useState([])
  const [adCreatives, setAdCreatives] = useState([])
  const [adPlayback, setAdPlayback] = useState(undefined)

  const load = useCallback(
    async (signal) => {
      setLoadError(null)
      setSaveError(null)
      setLoading(true)
      try {
        const row = await getContentById(id, { signal })
        if (signal?.aborted) return
        setContent(row)
      } catch (e) {
        if (e?.name === 'AbortError') return
        setContent(null)
        if (e?.status === 404) {
          setLoadError(null)
        } else {
          setLoadError(getApiErrorMessage(e))
        }
      } finally {
        if (!signal?.aborted) setLoading(false)
      }
    },
    [id],
  )

  useEffect(() => {
    const ac = new AbortController()
    void load(ac.signal)
    return () => ac.abort()
  }, [load])

  useEffect(() => {
    if (loading || !content) return
    if (location.hash !== '#monetization-ads') return
    const el = document.getElementById('monetization-ads')
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: 'smooth', block: 'start' }))
  }, [content?.id, loading, location.hash])

  const initialForm = useMemo(() => {
    if (!content) return EMPTY_CONTENT_FORM
    return {
      title: content.title ?? '',
      description: content.description ?? '',
      type: content.type ?? '',
      genre: content.genre ?? '',
      language: content.language ?? '',
      region: content.region ?? '',
      releaseDate: normalizeDateInput(content.releaseDate),
      ageRating: content.ageRating ?? '',
      monetization: content.monetization ?? '',
      accessType: defaultAccessTypeFromContent(content),
      tvodRentalPrice: content.tvodRentalPrice ?? '',
      tvodPurchasePrice: content.tvodPurchasePrice ?? '',
      publishingStatus: content.publishingStatus ?? '',
      visibility: content.visibility ?? '',
      tags: Array.isArray(content.tags) ? content.tags.join(', ') : '',
      adPreRoll: Boolean(content.adControls?.preRoll),
      adMidRoll: Boolean(content.adControls?.midRoll),
      adPostRoll: Boolean(content.adControls?.postRoll),
      adTimestamps: content.adControls?.timestamps ?? '',
      adScenarioId: content.adScenarioId ?? '',
      adBindPreroll:
        content.adCustomBindings && typeof content.adCustomBindings === 'object'
          ? content.adCustomBindings.prerollCreativeId ?? ''
          : '',
      adBindMidroll:
        content.adCustomBindings &&
        typeof content.adCustomBindings === 'object' &&
        Array.isArray(content.adCustomBindings.midrollCreativeIds)
          ? content.adCustomBindings.midrollCreativeIds.join(', ')
          : '',
      adBindPostroll:
        content.adCustomBindings && typeof content.adCustomBindings === 'object'
          ? content.adCustomBindings.postrollCreativeId ?? ''
          : '',
    }
  }, [content])

  const [form, setForm] = useState(EMPTY_CONTENT_FORM)
  useEffect(() => {
    setForm(initialForm)
  }, [initialForm])

  useEffect(() => {
    if (!content) return
    setClassificationTier(content.classification?.tier ?? 'U')
  }, [content?.id, content?.classification?.tier])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const [scenarios, creatives] = await Promise.all([listAdScenarios(), listAdCreatives()])
        if (!cancelled) {
          setAdScenarios(Array.isArray(scenarios) ? scenarios : [])
          setAdCreatives(Array.isArray(creatives) ? creatives : [])
        }
      } catch {
        if (!cancelled) {
          setAdScenarios([])
          setAdCreatives([])
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [content?.id])

  useEffect(() => {
    if (!content?.id) return
    let cancelled = false
    setAdPlayback(undefined)
    ;(async () => {
      try {
        const p = await getContentAdPlaybackPolicy(content.id)
        if (!cancelled) setAdPlayback(p ?? null)
      } catch {
        if (!cancelled) setAdPlayback(null)
      }
    })()
    return () => {
      cancelled = true
    }
  }, [content?.id, content?.adBreakPlan, content?.adScenarioId, content?.adControls, content?.adCustomBindings])

  useEffect(() => {
    if (!content?.id) {
      setCdnOverrideId('')
      return
    }
    setCdnOverrideId(content.cdnOverrideProvider?.id ?? content.cdnOverrideProviderId ?? '')
  }, [content?.id, content?.cdnOverrideProvider?.id, content?.cdnOverrideProviderId])

  useEffect(() => {
    let cancelled = false
    ;(async () => {
      try {
        const tenant = getTenantKey()
        const rows = await apiGet(`/api/distribution/cdn/providers?tenant=${encodeURIComponent(tenant)}`)
        if (!cancelled) setCdnProviders(Array.isArray(rows) ? rows : [])
      } catch {
        if (!cancelled) setCdnProviders([])
      }
    })()
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    listPlans()
      .then((rows) => {
        if (!cancelled) setSubscriptionPlans(Array.isArray(rows) ? rows : [])
      })
      .catch(() => {
        if (!cancelled) setSubscriptionPlans([])
      })
    return () => {
      cancelled = true
    }
  }, [])

  const runPlaybackPreview = useCallback(async () => {
    if (!content?.id) return
    setPlaybackLoading(true)
    setPlaybackError(null)
    try {
      const parentalUnlocked =
        pbParental === 'true' ? true : pbParental === 'false' ? false : undefined
      const userTier =
        pbUserTier === 'free' || pbUserTier === 'subscriber' ? pbUserTier : undefined
      const d = await fetchPlaybackDecision(content.id, {
        country: pbCountry.trim() || 'IN',
        vpn: pbVpn,
        deviceType: pbDeviceType.trim() || undefined,
        userTier,
        plan: pbPlan.trim() || undefined,
        parentalUnlocked,
      })
      setPlaybackDecision(d)
    } catch (e) {
      setPlaybackDecision(null)
      setPlaybackError(getApiErrorMessage(e))
    } finally {
      setPlaybackLoading(false)
    }
  }, [content?.id, pbCountry, pbVpn, pbDeviceType, pbUserTier, pbPlan, pbParental])

  useEffect(() => {
    if (!content?.id) {
      setPlaybackDecision(null)
      setPlaybackError(null)
      return undefined
    }
    setPbCountry('IN')
    setPbVpn(false)
    setPbDeviceType('')
    setPbUserTier('')
    setPbParental('omit')
    const ac = new AbortController()
    setPlaybackLoading(true)
    setPlaybackError(null)
    fetchPlaybackDecision(content.id, { country: 'IN', vpn: false }, { signal: ac.signal })
      .then((d) => {
        if (!ac.signal.aborted) setPlaybackDecision(d)
      })
      .catch((e) => {
        if (e?.name === 'AbortError' || ac.signal.aborted) return
        setPlaybackDecision(null)
        setPlaybackError(getApiErrorMessage(e))
      })
      .finally(() => {
        if (!ac.signal.aborted) setPlaybackLoading(false)
      })
    return () => ac.abort()
  }, [content?.id])

  useEffect(() => {
    if (!content?.id) return
    const hash = (location.hash || '').replace(/^#/, '')
    if (hash !== 'playback-decision-preview') return
    const t = window.requestAnimationFrame(() => {
      document.getElementById('playback-decision-preview')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
    return () => window.cancelAnimationFrame(t)
  }, [content?.id, location.hash])

  useEffect(() => {
    if (!content?.id) return
    let cancelled = false
    ;(async () => {
      try {
        const [poster, banner, thumbnail, source] = await Promise.all([
          getContentAssetUrl(content.id, 'poster'),
          getContentAssetUrl(content.id, 'banner'),
          getContentAssetUrl(content.id, 'thumbnail'),
          getContentAssetUrl(content.id, 'source'),
        ])
        if (cancelled) return
        setAssetUrls({
          poster: poster?.url ?? null,
          banner: banner?.url ?? null,
          thumbnail: thumbnail?.url ?? null,
          source: source?.url ?? null,
        })
      } catch {
        if (!cancelled) {
          setAssetUrls({ poster: null, banner: null, thumbnail: null, source: null })
        }
      }
    })()
    return () => {
      cancelled = true
    }
  }, [content?.id, content?.posterKey, content?.bannerKey, content?.thumbnailKey, content?.sourceObjectKey])

  const fetchPipelineJobs = useCallback(async () => {
    if (!content?.id) return
    setJobsLoading(true)
    try {
      const rows = await listPipelineJobs({ contentId: content.id })
      setPipelineJobs(Array.isArray(rows) ? rows : [])
    } catch {
      setPipelineJobs([])
    } finally {
      setJobsLoading(false)
    }
  }, [content?.id])

  useEffect(() => {
    if (!content?.id) return
    void fetchPipelineJobs()
    const t = setInterval(() => void fetchPipelineJobs(), 4000)
    return () => clearInterval(t)
  }, [content?.id, fetchPipelineJobs])

  const typeSelectOptions = useMemo(() => {
    const t = form.type
    if (t && !CONTENT_TYPE_OPTIONS.includes(t)) {
      return [...CONTENT_TYPE_OPTIONS, t]
    }
    return CONTENT_TYPE_OPTIONS
  }, [form.type])

  const genreSelectOptions = useMemo(() => stringOptionsWithCurrent(GENRE_CHOICES, form.genre), [form.genre])
  const languageSelectOptions = useMemo(
    () => stringOptionsWithCurrent(LANGUAGE_CHOICES, form.language),
    [form.language],
  )
  const regionSelectOptions = useMemo(() => stringOptionsWithCurrent(REGION_CHOICES, form.region), [form.region])
  const ageRatingSelectOptions = useMemo(
    () => stringOptionsWithCurrent(AGE_RATING_CHOICES, form.ageRating),
    [form.ageRating],
  )
  const publishingSelectOptions = useMemo(
    () => objectOptionsWithCurrent(PUBLISHING_STATUS_CHOICES, form.publishingStatus),
    [form.publishingStatus],
  )
  const visibilitySelectOptions = useMemo(
    () => objectOptionsWithCurrent(VISIBILITY_CHOICES, form.visibility),
    [form.visibility],
  )

  if (loading) {
    return (
      <div className="content-details-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Title details</p>
              <h2 className="page-title">Loading…</h2>
              <p className="page-subtitle">Loading…</p>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="content-details-page">
        <section className="page-header-card">
          <div className="page-header-content">
            <div>
              <p className="section-eyebrow">Title details</p>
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
                Back to library
              </button>
            </div>
          </div>
        </section>
      </div>
    )
  }

  if (!content) {
    return <DetailNotFound />
  }

  const pv = processingViewModel(content, pipelineJobs)

  const onField = (key) => (e) => {
    const value = e?.target?.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((prev) => ({ ...prev, [key]: value }))
  }

  const onSave = async () => {
    setSaving(true)
    setSaveError(null)
    try {
      const updated = await updateContentById(
        content.id,
        {
          title: form.title,
          description: form.description,
          type: form.type,
          genre: form.genre,
          language: form.language,
          region: form.region,
          releaseDate: form.releaseDate.trim() || null,
          ageRating: form.ageRating,
          monetization: form.monetization,
          accessType: form.accessType.trim() ? form.accessType.trim() : null,
          tvodRentalPrice: form.tvodRentalPrice.trim() ? form.tvodRentalPrice.trim() : null,
          tvodPurchasePrice: form.tvodPurchasePrice.trim() ? form.tvodPurchasePrice.trim() : null,
          ...(form.publishingStatus.trim()
            ? { publishingStatus: form.publishingStatus.trim() }
            : {}),
          ...(form.visibility.trim() ? { visibility: form.visibility.trim() } : {}),
          tags: form.tags
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean),
          adControls: {
            preRoll: form.adPreRoll,
            midRoll: form.adMidRoll,
            postRoll: form.adPostRoll,
            timestamps: form.adTimestamps,
          },
          adScenarioId: form.adScenarioId.trim() ? form.adScenarioId.trim() : null,
          adCustomBindings: (() => {
            const midIds = form.adBindMidroll
              .split(/[,\s]+/)
              .map((s) => s.trim())
              .filter(Boolean)
            const pr = form.adBindPreroll.trim()
            const po = form.adBindPostroll.trim()
            if (!pr && midIds.length === 0 && !po) return null
            return {
              prerollCreativeId: pr || null,
              midrollCreativeIds: midIds,
              postrollCreativeId: po || null,
            }
          })(),
        },
      )
      setContent(updated)
      try {
        const p = await getContentAdPlaybackPolicy(content.id)
        setAdPlayback(p)
      } catch {
        /* ignore */
      }
      await runPlaybackPreview()
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setSaving(false)
    }
  }

  const onUploadSource = async () => {
    if (!pickedSourceFile) return
    if (pickedSourceFile.size > UPLOAD_MAX_SOURCE_VIDEO_BYTES) {
      setSaveError(`Source file is too large (max ${UPLOAD_SOURCE_VIDEO_LIMIT_LABEL}).`)
      return
    }
    setUploadingSource(true)
    setUploadProgress(0)
    setSaveError(null)
    try {
      await uploadContentSource(content.id, pickedSourceFile, {
        onProgress: (f) => setUploadProgress(f),
      })
      setPickedSourceFile(null)
      if (sourceFileInputRef.current) sourceFileInputRef.current.value = ''
      await load()
      await fetchPipelineJobs()
    } catch (e) {
      setSaveError(
        getApiErrorMessage(e) ||
          'Upload failed. Check the file size and your connection. If it keeps happening, ask your administrator to confirm media storage and your upload permissions.',
      )
    } finally {
      setUploadingSource(false)
      setUploadProgress(0)
    }
  }

  const onPickArtwork = async (kind, event) => {
    const f = event.target.files?.[0]
    event.target.value = ''
    if (!f || !content?.id) return
    if (f.size > UPLOAD_MAX_IMAGE_BYTES) {
      setSaveError(`Image is too large (max ${UPLOAD_IMAGE_LIMIT_LABEL} per poster, thumbnail, or banner).`)
      return
    }
    setUploadingImageKind(kind)
    setSaveError(null)
    try {
      await uploadContentImageAsset(content.id, kind, f)
      await load()
    } catch (e) {
      setSaveError(
        getApiErrorMessage(e) ||
          'Image upload failed. Check the file size and format. If it keeps happening, ask your administrator to confirm image storage and your permissions.',
      )
    } finally {
      setUploadingImageKind(null)
    }
  }

  const failedJobCount = pipelineJobs.filter((j) => j.status === 'failed').length

  const onRetryAllFailedJobs = async () => {
    if (!content?.id || failedJobCount === 0) return
    setJobsRetrying(true)
    setSaveError(null)
    try {
      await retryFailedPipelineJobsForContent(content.id)
      await fetchPipelineJobs()
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setJobsRetrying(false)
    }
  }

  const onRetryOneJob = async (jobId) => {
    setJobsRetrying(true)
    setSaveError(null)
    try {
      await retryPipelineJob(jobId)
      await fetchPipelineJobs()
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setJobsRetrying(false)
    }
  }

  const onPublishToCatalog = async () => {
    setPublishingCatalog(true)
    setSaveError(null)
    try {
      if (isIndiaCatalogRegion(form.region)) {
        await upsertContentClassification(content.id, { tier: classificationTier })
      }
      await updateContentById(content.id, {
        publishingStatus: 'Published',
        status: 'Active',
        ageRating: form.ageRating || undefined,
      })
      navigate('/content')
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setPublishingCatalog(false)
    }
  }

  const onSaveCdnOverride = async () => {
    if (!content?.id) return
    setCdnSaving(true)
    setSaveError(null)
    try {
      const updated = await updateContentById(content.id, {
        cdnOverrideProviderId: cdnOverrideId.trim() ? cdnOverrideId.trim() : null,
      })
      setContent(updated)
      await runPlaybackPreview()
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setCdnSaving(false)
    }
  }

  const onSaveClassification = async () => {
    setSavingClass(true)
    setSaveError(null)
    try {
      await upsertContentClassification(content.id, { tier: classificationTier })
      await load()
      await runPlaybackPreview()
    } catch (e) {
      setSaveError(getApiErrorMessage(e))
    } finally {
      setSavingClass(false)
    }
  }

  const indiaCatalog = isIndiaCatalogRegion(form.region)

  return (
    <div className="content-details-page">
      {saveError ? (
        <p className="page-subtitle" role="alert" style={{ color: '#f87171', padding: '0 1.5rem' }}>
          {saveError}
        </p>
      ) : null}
      <section className="page-header-card">
        <div className="page-header-content">
          <div className="details-header-left">
            <div className="details-poster">
              {assetUrls.poster || assetUrls.thumbnail ? (
                <img src={assetUrls.poster || assetUrls.thumbnail} alt="" />
              ) : null}
            </div>

            <div>
              <p className="section-eyebrow">Title details</p>
              <h2 className="page-title">{content.title}</h2>
              <p className="page-subtitle">
                {content.type} • {content.genre || '—'} • {content.region || '—'} • {content.language || '—'}
                {normalizeDateInput(content.releaseDate)
                  ? ` • Release ${normalizeDateInput(content.releaseDate)}`
                  : ''}{' '}
                • Content ID: {content.id}
              </p>
              <p className="page-subtitle" style={{ marginTop: '0.35rem', opacity: 0.85 }}>
                Created {formatDateTime(content.createdAt)} · Updated {formatDateTime(content.updatedAt)}
              </p>

              <div className="details-badges">
                <span className={`status-chip ${String(content.status ?? '').toLowerCase()}`}>{content.status}</span>
                <span className="mono-badge">{content.monetization}</span>
                <span className="details-badge">{pv.streamingOutput}</span>
              </div>
            </div>
          </div>

          <div className="page-header-actions">
            <button
              className="secondary-btn"
              onClick={() => navigate(`/content/${content.id}/processing`)}
            >
              Processing
            </button>
            {content.hasEpisodes && (
              <button
                className="secondary-btn"
                onClick={() => navigate(`/content/${content.id}/episodes`)}
              >
                Manage Episodes
              </button>
            )}
            <button className="primary-btn" onClick={onSave} disabled={saving}>
              {saving ? 'Saving…' : 'Save Changes'}
            </button>
          </div>
        </div>
      </section>

      <div className="content-details-layout">
        <div className="details-main-stack">
          <section className="dashboard-card">
            <div className="section-header">
              <h2>Processing status</h2>
              <button
                className="text-action"
                onClick={() => navigate(`/content/${content.id}/processing`)}
              >
                Full detail
              </button>
            </div>

            <div className="processing-grid">
              <div className="processing-card">
                <span>Source Upload</span>
                <strong>{pv.sourceStatus}</strong>
              </div>
              <div className="processing-card">
                <span>Transcoding</span>
                <strong>{pv.transcodeStatus}</strong>
              </div>
              <div className="processing-card">
                <span>Packaging</span>
                <strong>{pv.packageStatus}</strong>
              </div>
              <div className="processing-card">
                <span>DRM / Security</span>
                <strong>{pv.drmStatus}</strong>
              </div>
            </div>

            <div className="job-info-box">
              <div className="job-info-row">
                <span>Pipeline Status</span>
                <strong>{pv.pipelineStatus}</strong>
              </div>
              <div className="job-info-row">
                <span>Last Job ID</span>
                <strong>{pv.jobId}</strong>
              </div>
              <div className="job-info-row">
                <span>Streaming Output</span>
                <strong>{pv.streamingOutput}</strong>
              </div>
              <div className="job-info-row">
                <span>Retry Available</span>
                <strong>{pv.retryAvailable}</strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Pipeline jobs</h2>
              <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={jobsRetrying || jobsLoading || failedJobCount === 0}
                  onClick={() => void onRetryAllFailedJobs()}
                  title="Retry every failed step for this title"
                >
                  {jobsRetrying ? 'Retrying…' : `Retry all failed (${failedJobCount})`}
                </button>
                <button type="button" className="text-action" onClick={() => void fetchPipelineJobs()} disabled={jobsLoading}>
                  {jobsLoading ? 'Refreshing…' : 'Refresh'}
                </button>
              </div>
            </div>
            <LiveVodQueueControls
              contentId={content?.id}
              onQueued={fetchPipelineJobs}
              buttonVariant="secondary"
              disabled={jobsRetrying}
            />
            <div className="table-wrap wizard-jobs-table-wrap">
              <table className="dashboard-table wizard-jobs-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Source</th>
                    <th>Status</th>
                    <th>Progress</th>
                    <th>Error / note</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {pipelineJobs.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="page-subtitle">No jobs for this title yet.</td>
                    </tr>
                  ) : (
                    pipelineJobs.map((j) => {
                      const liveEvId = liveEventIdFromPipelineJob(j)
                      return (
                      <tr key={j.id}>
                        <td>{j.type}</td>
                        <td className="page-subtitle" style={{ fontSize: 13 }}>
                          {j.type === 'live_vod' && liveEvId ? (
                            <Link className="text-action" to={`/distribution/live-events/${liveEvId}`}>
                              Live event
                            </Link>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td>{j.status}</td>
                        <td>{j.progress ?? 0}%</td>
                        <td className="mono-badge" style={{ whiteSpace: 'pre-wrap', fontSize: '12px', maxWidth: '420px' }}>
                          {j.error || (j.status === 'failed' ? '—' : '')}
                        </td>
                        <td>
                          {j.status === 'failed' ? (
                            <button
                              type="button"
                              className="text-action"
                              disabled={jobsRetrying}
                              onClick={() => void onRetryOneJob(j.id)}
                            >
                              Retry
                            </button>
                          ) : (
                            '—'
                          )}
                        </td>
                      </tr>
                      )
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section id="playback-decision-preview" className="dashboard-card">
            <div className="section-header">
              <h2>Playback preview</h2>
              <button
                type="button"
                className="secondary-btn"
                disabled={playbackLoading}
                onClick={() => void runPlaybackPreview()}
              >
                {playbackLoading ? 'Evaluating…' : 'Run preview'}
              </button>
            </div>
            <p className="page-subtitle" style={{ marginBottom: '1rem' }}>
              Try a viewer-style scenario (country, VPN, device, tier, subscription plan, parental). Playback uses geo
              rules, rights windows, entitlement matrix rows, parental tier, DRM, and CDN routing—including any per-title
              CDN override. For subscriber tier, pick a plan name that matches your Product catalogue pack.
            </p>
            <div className="form-grid-2" style={{ marginBottom: '1rem' }}>
              <div className="form-field">
                <FieldLabel htmlFor="pb-country" hint={H.detail.pbCountry}>
                  Country (ISO)
                </FieldLabel>
                <input
                  id="pb-country"
                  type="text"
                  value={pbCountry}
                  onChange={(e) => setPbCountry(e.target.value.toUpperCase())}
                  maxLength={8}
                  placeholder="IN"
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pb-device" hint={H.detail.pbDevice}>
                  Device type
                </FieldLabel>
                <input
                  id="pb-device"
                  type="text"
                  value={pbDeviceType}
                  onChange={(e) => setPbDeviceType(e.target.value)}
                  placeholder="e.g. tv, mobile"
                />
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pb-tier" hint={H.detail.pbTier}>
                  User tier
                </FieldLabel>
                <select id="pb-tier" value={pbUserTier} onChange={(e) => setPbUserTier(e.target.value)}>
                  <option value="">— omit —</option>
                  <option value="free">free</option>
                  <option value="subscriber">subscriber</option>
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pb-plan" hint={H.detail.pbPlan}>
                  Subscription plan
                </FieldLabel>
                <select
                  id="pb-plan"
                  value={pbPlan}
                  onChange={(e) => setPbPlan(e.target.value)}
                  disabled={pbUserTier !== 'subscriber' && !pbPlan}
                  title={pbUserTier === 'subscriber' ? 'Plan name must match entitlement matrix' : 'Optional when tier is subscriber'}
                >
                  <option value="">— none —</option>
                  {subscriptionPlans.map((p) => (
                    <option key={p.id} value={p.name}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <FieldLabel htmlFor="pb-parental" hint={H.detail.pbParental}>
                  Parental unlocked
                </FieldLabel>
                <select id="pb-parental" value={pbParental} onChange={(e) => setPbParental(e.target.value)}>
                  <option value="omit">— omit (no PIN check) —</option>
                  <option value="true">true</option>
                  <option value="false">false (locked kids profile)</option>
                </select>
              </div>
              <div className="form-field full-span">
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                  <input
                    id="pb-vpn"
                    type="checkbox"
                    checked={pbVpn}
                    onChange={(e) => setPbVpn(e.target.checked)}
                  />
                  <FieldLabel htmlFor="pb-vpn" hint={H.detail.pbVpn}>
                    VPN / datacenter client
                  </FieldLabel>
                </div>
              </div>
            </div>
            {playbackError ? (
              <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginBottom: '0.75rem' }}>
                {playbackError}
              </p>
            ) : null}
            {playbackDecision ? (
              <div className="playback-preview-result">
                <p style={{ marginBottom: '0.5rem' }}>
                  <span className="page-subtitle">Allow: </span>
                  <strong
                    className="mono-badge"
                    style={{
                      background: playbackDecision.allow ? 'rgba(34,197,94,0.15)' : 'rgba(248,113,113,0.15)',
                    }}
                  >
                    {playbackDecision.allow ? 'yes' : 'no'}
                  </strong>
                  <span className="page-subtitle"> · reason: </span>
                  <code>{playbackDecision.reason}</code>
                </p>
                {playbackDecision.delivery ? (
                  <p className="page-subtitle" style={{ marginBottom: '0.5rem' }}>
                    CDN: <strong>{playbackDecision.delivery.cdnProviderName ?? '—'}</strong> (
                    {playbackDecision.delivery.source})
                  </p>
                ) : null}
                {playbackDecision.entitlement ? (
                  <p className="page-subtitle" style={{ marginBottom: '0.5rem' }}>
                    Entitlement: <strong>{playbackDecision.entitlement.plan}</strong> ·{' '}
                    {playbackDecision.entitlement.regions} · {playbackDecision.entitlement.access}
                  </p>
                ) : null}
                {Array.isArray(playbackDecision.remediationHints) && playbackDecision.remediationHints.length > 0 ? (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <p className="page-subtitle" style={{ marginBottom: '0.25rem' }}>
                      Remediation
                    </p>
                    <ul style={{ margin: 0, paddingLeft: '1.25rem' }}>
                      {playbackDecision.remediationHints.map((h, i) => (
                        <li key={i}>{h}</li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                {Array.isArray(playbackDecision.appliedRules) && playbackDecision.appliedRules.length > 0 ? (
                  <div style={{ marginBottom: '0.75rem' }}>
                    <p className="page-subtitle" style={{ marginBottom: '0.25rem' }}>
                      Applied rules
                    </p>
                    <ul style={{ margin: 0, paddingLeft: '1.25rem', fontSize: '13px' }}>
                      {playbackDecision.appliedRules.map((r, i) => (
                        <li key={i}>
                          <strong>{r.layer}</strong>: {r.label}
                          {r.detail ? <span className="page-subtitle"> — {r.detail}</span> : null}
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
                <p className="page-subtitle">
                  Active DRM policy rows: <strong>{playbackDecision.drmPolicies?.length ?? 0}</strong>
                  {playbackDecision.classification?.tier ? (
                    <>
                      {' '}
                      · Classification: <strong>{playbackDecision.classification.tier}</strong>
                      {playbackDecision.classification.parentalLockRequired ? ' (parental tier)' : ''}
                    </>
                  ) : null}
                </p>
                <details style={{ marginTop: '1rem' }}>
                  <summary className="page-subtitle" style={{ cursor: 'pointer', userSelect: 'none' }}>
                    Technical details (JSON)
                  </summary>
                  <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginTop: '0.5rem' }}>
                    <button
                      type="button"
                      className="secondary-btn"
                      onClick={() => {
                        void navigator.clipboard?.writeText?.(JSON.stringify(playbackDecision, null, 2))
                        setPlaybackJsonCopied(true)
                        window.setTimeout(() => setPlaybackJsonCopied(false), 2000)
                      }}
                    >
                      {playbackJsonCopied ? 'Copied' : 'Copy JSON'}
                    </button>
                  </div>
                  <pre
                    className="mono-badge"
                    style={{
                      marginTop: '0.5rem',
                      maxHeight: 'min(420px, 50vh)',
                      overflow: 'auto',
                      fontSize: '12px',
                      padding: '0.75rem',
                      whiteSpace: 'pre-wrap',
                      wordBreak: 'break-word',
                    }}
                  >
                    {JSON.stringify(playbackDecision, null, 2)}
                  </pre>
                </details>
              </div>
            ) : !playbackLoading && !playbackError ? (
              <p className="page-subtitle">No result yet.</p>
            ) : null}
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Metadata</h2>
            </div>

            <div className="form-grid-2">
              <div className="form-field full-span">
                <FieldLabel hint={H.detail.title}>Title</FieldLabel>
                <input type="text" value={form.title} onChange={onField('title')} />
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.description}>Description</FieldLabel>
                <textarea rows="5" value={form.description} onChange={onField('description')} />
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.type}>Content type</FieldLabel>
                <select value={form.type} onChange={onField('type')}>
                  {typeSelectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.genre}>Genre</FieldLabel>
                <select value={form.genre} onChange={onField('genre')}>
                  {genreSelectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.language}>Language</FieldLabel>
                <select value={form.language} onChange={onField('language')}>
                  {languageSelectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.region}>Region</FieldLabel>
                <select value={form.region} onChange={onField('region')}>
                  {regionSelectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.releaseDate}>Release date</FieldLabel>
                <input type="date" value={form.releaseDate ?? ''} onChange={onField('releaseDate')} />
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.ageRating}>Age Rating</FieldLabel>
                <select value={form.ageRating} onChange={onField('ageRating')}>
                  {ageRatingSelectOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.tags}>Tags</FieldLabel>
                <input type="text" value={form.tags} onChange={onField('tags')} />
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Record info</h2>
            </div>
            <div className="asset-info-table">
              <div className="asset-info-row">
                <span>Created</span>
                <strong>{formatDateTime(content.createdAt)}</strong>
              </div>
              <div className="asset-info-row">
                <span>Last updated</span>
                <strong>{formatDateTime(content.updatedAt)}</strong>
              </div>
              <div className="asset-info-row">
                <span>Organization</span>
                <strong>{content.tenant?.name ?? '—'}</strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Artwork & media assets</h2>
            </div>

            <div className="details-source-upload">
              <h3 className="section-eyebrow" style={{ marginBottom: '0.5rem' }}>
                Source video
              </h3>
              <p className="page-subtitle" style={{ marginTop: 0 }}>
                Maximum file size <strong>{UPLOAD_SOURCE_VIDEO_LIMIT_LABEL}</strong>.
              </p>
              <div className="wizard-upload-zone" style={{ marginTop: '12px' }}>
                <input
                  ref={sourceFileInputRef}
                  type="file"
                  accept="video/*,.mp4,.mov,.m4v,.webm,.mkv"
                  className="wizard-file-input"
                  id="details-source-file"
                  onChange={(e) => setPickedSourceFile(e.target.files?.[0] ?? null)}
                />
                <label htmlFor="details-source-file" className="wizard-file-label" title={H.detail.sourceFile}>
                  {pickedSourceFile ? pickedSourceFile.name : 'Choose video file'}
                </label>
              </div>
              {uploadingSource ? (
                <>
                  <div className="wizard-progress-wrap" aria-hidden style={{ marginTop: '12px' }}>
                    <div className="wizard-progress-bar" style={{ width: `${Math.round(uploadProgress * 100)}%` }} />
                  </div>
                  <p className="page-subtitle" style={{ marginTop: '10px' }}>
                    Uploading… {Math.round(uploadProgress * 100)}%
                  </p>
                </>
              ) : null}
              <div style={{ marginTop: '12px', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <button
                  type="button"
                  className="primary-btn"
                  disabled={uploadingSource || !pickedSourceFile}
                  onClick={() => void onUploadSource()}
                >
                  {uploadingSource ? 'Uploading…' : 'Upload source'}
                </button>
              </div>
              {assetUrls.source ? (
                <div style={{ marginTop: '16px' }}>
                  <h4 className="section-eyebrow" style={{ marginBottom: '8px' }}>
                    Source preview
                  </h4>
                  {content?.id ? (
                    <PreviewVideoWithAds contentId={content.id} sourceUrl={assetUrls.source} />
                  ) : (
                    <video className="details-source-video" controls playsInline src={assetUrls.source} />
                  )}
                </div>
              ) : (
                <p className="page-subtitle" style={{ marginTop: '12px' }}>Preview appears after upload.</p>
              )}
            </div>

            <div className="artwork-grid">
              <div className="upload-tile">
                <div className="upload-preview poster-preview">
                  {assetUrls.poster ? <img src={assetUrls.poster} alt="" /> : null}
                </div>
                <div className="upload-meta">
                  <h4>Poster</h4>
                  <p>Primary poster for details page and TV browse surfaces. Max {UPLOAD_IMAGE_LIMIT_LABEL}.</p>
                </div>
                <input
                  ref={posterInputRef}
                  type="file"
                  accept="image/*"
                  className="wizard-file-input"
                  id="details-poster-file"
                  onChange={(e) => void onPickArtwork('poster', e)}
                />
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={uploadingImageKind === 'poster'}
                  onClick={() => posterInputRef.current?.click()}
                >
                  {uploadingImageKind === 'poster' ? 'Uploading…' : 'Replace Poster'}
                </button>
              </div>

              <div className="upload-tile">
                <div className="upload-preview thumbnail-preview">
                  {assetUrls.thumbnail ? <img src={assetUrls.thumbnail} alt="" /> : null}
                </div>
                <div className="upload-meta">
                  <h4>Thumbnail</h4>
                  <p>Used in rows, grid cards, and search results. Max {UPLOAD_IMAGE_LIMIT_LABEL}.</p>
                </div>
                <input
                  ref={thumbInputRef}
                  type="file"
                  accept="image/*"
                  className="wizard-file-input"
                  id="details-thumb-file"
                  onChange={(e) => void onPickArtwork('thumbnail', e)}
                />
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={uploadingImageKind === 'thumbnail'}
                  onClick={() => thumbInputRef.current?.click()}
                >
                  {uploadingImageKind === 'thumbnail' ? 'Uploading…' : 'Replace Thumbnail'}
                </button>
              </div>

              <div className="upload-tile">
                <div className="upload-preview banner-preview">
                  {assetUrls.banner ? <img src={assetUrls.banner} alt="" /> : null}
                </div>
                <div className="upload-meta">
                  <h4>Banner</h4>
                  <p>Used for campaigns, hero placements, and home merchandising. Max {UPLOAD_IMAGE_LIMIT_LABEL}.</p>
                </div>
                <input
                  ref={bannerInputRef}
                  type="file"
                  accept="image/*"
                  className="wizard-file-input"
                  id="details-banner-file"
                  onChange={(e) => void onPickArtwork('banner', e)}
                />
                <button
                  type="button"
                  className="secondary-btn"
                  disabled={uploadingImageKind === 'banner'}
                  onClick={() => bannerInputRef.current?.click()}
                >
                  {uploadingImageKind === 'banner' ? 'Uploading…' : 'Replace Banner'}
                </button>
              </div>
            </div>

            <div className="asset-info-table">
              <div className="asset-info-row">
                <span>Source file</span>
                <strong>{content.sourceFile ?? '—'}</strong>
              </div>
              <div className="asset-info-row">
                <span>Output manifest</span>
                <strong>{content.outputManifest ?? '—'}</strong>
              </div>
              <div className="asset-info-row">
                <span>Subtitle tracks</span>
                <strong>
                  {Array.isArray(content.subtitles) && content.subtitles.length > 0
                    ? content.subtitles.join(', ')
                    : '—'}
                </strong>
              </div>
            </div>
          </section>

          <section className="dashboard-card" id="monetization-ads">
            <div className="section-header">
              <h2>Monetization & access</h2>
              <button className="text-action" onClick={() => navigate('/product-catalogue')}>
                Open entitlement rules
              </button>
            </div>

            <div className="form-grid-2">
              <div className="form-field">
                <FieldLabel hint={H.detail.monetization}>Monetization Model</FieldLabel>
                <select value={form.monetization} onChange={onField('monetization')}>
                  <option>SVOD</option>
                  <option>TVOD</option>
                  <option>AVOD</option>
                  <option>Hybrid</option>
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.accessType}>Access type</FieldLabel>
                <select value={form.accessType} onChange={onField('accessType')}>
                  <option value="Free">Free</option>
                  <option value="Subscription Only">Subscription only</option>
                  <option value="Rental">Rental</option>
                  <option value="Purchase">Purchase</option>
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.rentalPrice}>Rental price</FieldLabel>
                <input
                  type="text"
                  value={form.tvodRentalPrice}
                  onChange={onField('tvodRentalPrice')}
                  placeholder="e.g. ₹199 or $4.99"
                />
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.purchasePrice}>Purchase price</FieldLabel>
                <input
                  type="text"
                  value={form.tvodPurchasePrice}
                  onChange={onField('tvodPurchasePrice')}
                  placeholder="e.g. ₹499 or $12.99"
                />
              </div>

              <div className="form-field full-span">
                <FieldLabel hint="Enable which ad break types apply when this title plays.">
                  Ad Controls
                </FieldLabel>
                <div className="inline-checkbox-row">
                  <label className="checkbox-row" title={H.detail.adPreRoll}>
                    <input type="checkbox" checked={form.adPreRoll} onChange={onField('adPreRoll')} />
                    <span>Pre-roll</span>
                  </label>
                  <label className="checkbox-row" title={H.detail.adMidRoll}>
                    <input type="checkbox" checked={form.adMidRoll} onChange={onField('adMidRoll')} />
                    <span>Mid-roll</span>
                  </label>
                  <label className="checkbox-row" title={H.detail.adPostRoll}>
                    <input type="checkbox" checked={form.adPostRoll} onChange={onField('adPostRoll')} />
                    <span>Post-roll</span>
                  </label>
                </div>
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.adTimestamps}>Mid-roll Timestamps</FieldLabel>
                <input type="text" value={form.adTimestamps} onChange={onField('adTimestamps')} />
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.adScenario}>Ad scenario</FieldLabel>
                <select value={form.adScenarioId} onChange={onField('adScenarioId')}>
                  <option value="">— None —</option>
                  {adScenarios.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.title}
                    </option>
                  ))}
                </select>
                <p className="page-subtitle" style={{ marginTop: '8px' }}>
                  Manage templates in{' '}
                  <button type="button" className="text-link" onClick={() => navigate('/ads')}>
                    Advertising
                  </button>
                  .
                </p>
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.adPreRollUpload}>Pre-roll — custom MP4</FieldLabel>
                <select value={form.adBindPreroll} onChange={onField('adBindPreroll')}>
                  <option value="">— None —</option>
                  {adCreatives.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.adMidRollUpload}>Mid-roll — uploads in cue order</FieldLabel>
                <input
                  type="text"
                  value={form.adBindMidroll}
                  onChange={onField('adBindMidroll')}
                  placeholder="Comma-separated, same order as mid-roll timestamps above"
                />
              </div>

              <div className="form-field full-span">
                <FieldLabel hint={H.detail.adPostRollUpload}>Post-roll — custom MP4</FieldLabel>
                <select value={form.adBindPostroll} onChange={onField('adBindPostroll')}>
                  <option value="">— None —</option>
                  {adCreatives.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </section>

          <section className="dashboard-card">
            <div className="section-header">
              <h2>Ad playback</h2>
            </div>
            {adPlayback === undefined ? (
              <p className="page-subtitle">Loading summary…</p>
            ) : adPlayback?.plan ? (
              <div style={{ marginTop: '12px' }}>
                <div className="asset-info-table" style={{ marginBottom: '1rem' }}>
                  <div className="asset-info-row">
                    <span>Delivery</span>
                    <strong>{adPlayback.plan.delivery?.mode ?? '—'}</strong>
                  </div>
                  <div className="asset-info-row">
                    <span>Ad scenario</span>
                    <strong>{adPlayback.plan.scenario?.title || '—'}</strong>
                  </div>
                  <div className="asset-info-row">
                    <span>Runtime</span>
                    <strong>
                      {adPlayback.plan.sourceDurationSec != null
                        ? formatAdCueOffsetSec(adPlayback.plan.sourceDurationSec)
                        : '—'}
                    </strong>
                  </div>
                </div>
                {Array.isArray(adPlayback.plan.cues) && adPlayback.plan.cues.length > 0 ? (
                  <div className="table-wrap" style={{ overflowX: 'auto' }}>
                    <table className="data-table" style={{ width: '100%', fontSize: '0.9rem' }}>
                      <thead>
                        <tr>
                          <th>Cue</th>
                          <th>When</th>
                          <th>Source</th>
                        </tr>
                      </thead>
                      <tbody>
                        {adPlayback.plan.cues.map((cue) => (
                          <tr key={cue.id}>
                            <td style={{ textTransform: 'capitalize' }}>{cue.type ?? '—'}</td>
                            <td>{formatAdCueOffsetSec(cue.offsetSec)}</td>
                            <td>{adCueDeliveryLabel(cue)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <p className="page-subtitle">No ad cues yet. Turn on pre-roll, mid-roll, or post-roll and save.</p>
                )}
                {Array.isArray(adPlayback.plan.notes) && adPlayback.plan.notes.length > 0 ? (
                  <ul className="page-subtitle" style={{ marginTop: '1rem', paddingLeft: '1.25rem' }}>
                    {adPlayback.plan.notes.map((n, i) => (
                      <li key={i}>{n}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : (
              <p className="page-subtitle">Summary isn’t available. Save your changes and try again.</p>
            )}
          </section>
        </div>

        <aside className="details-side-panel">
          {indiaCatalog ? (
            <section className="dashboard-card side-panel-card">
              <div className="section-header">
                <h2>India classification</h2>
              </div>
              <p className="page-subtitle" style={{ marginBottom: '0.75rem' }}>
                Required before you publish titles distributed in India—set the official rating tier.
              </p>
              {content.classification ? (
                <p className="mono-badge" style={{ marginBottom: '0.5rem' }}>
                  Current tier: {content.classification.tier}
                </p>
              ) : (
                <p role="status" style={{ color: '#fcd34d', marginBottom: '0.5rem' }}>
                  No tier on file — assign before publishing.
                </p>
              )}
              <div className="form-field">
                <FieldLabel htmlFor="classification-tier" hint={H.detail.classification}>
                  Tier
                </FieldLabel>
                <select
                  id="classification-tier"
                  value={classificationTier}
                  onChange={(e) => setClassificationTier(e.target.value)}
                >
                  {CLASSIFICATION_TIERS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={savingClass}
                onClick={() => void onSaveClassification()}
              >
                {savingClass ? 'Saving…' : 'Save classification'}
              </button>
            </section>
          ) : null}

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>CDN override</h2>
            </div>
            <div className="form-field">
              <FieldLabel htmlFor="cdn-override-select" hint={H.detail.cdnOverride}>
                Provider
              </FieldLabel>
              <select
                id="cdn-override-select"
                value={cdnOverrideId}
                onChange={(e) => setCdnOverrideId(e.target.value)}
              >
                <option value="">— Use routing rules —</option>
                {cdnProviders.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.status})
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              className="secondary-btn full-width"
              disabled={cdnSaving}
              onClick={() => void onSaveCdnOverride()}
            >
              {cdnSaving ? 'Saving…' : 'Save CDN override'}
            </button>
          </section>

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Publishing</h2>
            </div>
            <button
              type="button"
              className="primary-btn full-width"
              style={{ marginBottom: '1rem' }}
              disabled={publishingCatalog || saving}
              onClick={() => void onPublishToCatalog()}
            >
              {publishingCatalog ? 'Publishing…' : 'Publish to catalog'}
            </button>

            <div className="side-stack">
              <div className="form-field">
                <FieldLabel hint={H.detail.publishingStatus}>Status</FieldLabel>
                <select value={form.publishingStatus} onChange={onField('publishingStatus')}>
                  <option value="">Not set</option>
                  {publishingSelectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="form-field">
                <FieldLabel hint={H.detail.visibility}>Visibility</FieldLabel>
                <select value={form.visibility} onChange={onField('visibility')}>
                  <option value="">Not set</option>
                  {visibilitySelectOptions.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

            </div>
          </section>

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Actions</h2>
            </div>

            <div className="side-actions">
              <button
                type="button"
                className="secondary-btn full-width"
                disabled={jobsRetrying || jobsLoading}
                onClick={() => {
                  if (failedJobCount > 0) {
                    void onRetryAllFailedJobs()
                  } else {
                    navigate(`/content/${content.id}/processing`)
                  }
                }}
              >
                {jobsRetrying
                  ? 'Retrying…'
                  : failedJobCount > 0
                    ? `Retry failed jobs (${failedJobCount})`
                    : 'Open processing'}
              </button>
              {content.hasEpisodes && (
                <button
                  className="secondary-btn full-width"
                  onClick={() => navigate(`/content/${content.id}/episodes`)}
                >
                  Open Episode Manager
                </button>
              )}
              <button className="secondary-btn full-width" onClick={() => navigate('/collections')}>
                Add to Collection
              </button>
            </div>
          </section>

          <section className="dashboard-card side-panel-card">
            <div className="section-header">
              <h2>Activity</h2>
            </div>

            <ul className="simple-list">
              {(Array.isArray(content.activity) ? content.activity : []).map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </aside>
      </div>

      <section className="sticky-action-bar">
        <div className="sticky-action-left">
          <span className={`sticky-status-dot ${content.status === 'Active' ? 'success-dot' : ''}`} />
          <span>
            {content.status === 'Active'
              ? `Catalog status Active · updated ${formatDateTime(content.updatedAt)}`
              : `${content.status ?? 'Draft'} · updated ${formatDateTime(content.updatedAt)}`}
          </span>
        </div>

        <div className="sticky-action-right">
          <button className="secondary-btn" onClick={() => setForm(initialForm)} disabled={saving}>
            Discard
          </button>
          <button className="secondary-btn" onClick={onSave} disabled={saving}>
            Save Draft
          </button>
          <button className="primary-btn" onClick={onSave} disabled={saving}>
            Update Content
          </button>
        </div>
      </section>
    </div>
  )
}
