import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import FieldLabel from '../../components/common/FieldLabel'
import LiveVodQueueControls from '../../components/pipeline/LiveVodQueueControls'
import { H } from '../../lib/fieldHints'
import { getApiErrorMessage } from '../../lib/api'
import { CLASSIFICATION_TIERS, isIndiaCatalogRegion } from '../../lib/indiaCatalog'
import {
  createContent,
  getContentAssetUrl,
  updateContentById,
  uploadContentImageAsset,
  uploadContentSource,
  upsertContentClassification,
} from '../../lib/contentApi'
import { fetchAdPolicy, listAdCreatives, listAdScenarios, uploadAdCreative } from '../../lib/monetizationApi'
import { liveEventIdFromPipelineJob } from '../../lib/pipelineJobLinks'
import { listPipelineJobs, retryFailedPipelineJobsForContent, retryPipelineJob } from '../../lib/pipelineApi'
import {
  UPLOAD_IMAGE_LIMIT_LABEL,
  UPLOAD_MAX_IMAGE_BYTES,
  UPLOAD_MAX_SOURCE_VIDEO_BYTES,
  UPLOAD_SOURCE_VIDEO_LIMIT_LABEL,
} from '../../lib/uploadLimits'

const ACCESS_TYPE_BY_MONETIZATION = {
  SVOD: 'Subscription Only',
  TVOD: 'Purchase',
  AVOD: 'Free',
  Hybrid: 'Subscription Only',
}

const STEPS = [
  { n: 1, label: 'Basics' },
  { n: 2, label: 'Source file' },
  { n: 3, label: 'Ads' },
  { n: 4, label: 'Processing' },
  { n: 5, label: 'Done' },
]

function parseTags(raw) {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
}

export default function CreateContentPage() {
  const navigate = useNavigate()
  const fileInputRef = useRef(null)
  const posterRef = useRef(null)
  const bannerRef = useRef(null)
  const thumbRef = useRef(null)
  const adCreativeFileRef = useRef(null)

  const [step, setStep] = useState(1)
  const [created, setCreated] = useState(null)
  const [skippedUpload, setSkippedUpload] = useState(false)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [type, setType] = useState('Movie')
  const [genre, setGenre] = useState('Drama')
  const [language, setLanguage] = useState('English')
  const [region, setRegion] = useState('Global')
  const [releaseDate, setReleaseDate] = useState('')
  const [ageRating, setAgeRating] = useState('U/A 16+')
  const [tags, setTags] = useState('')
  const [monetization, setMonetization] = useState('SVOD')
  const [accessType, setAccessType] = useState('Subscription Only')
  const [tvodRentalPrice, setTvodRentalPrice] = useState('')
  const [tvodPurchasePrice, setTvodPurchasePrice] = useState('')
  const [classificationTier, setClassificationTier] = useState('U')

  const [pickedFile, setPickedFile] = useState(null)
  const [uploading, setUploading] = useState(false)
  const [uploadProgress, setUploadProgress] = useState(0)

  const [jobs, setJobs] = useState([])
  const [jobsLoading, setJobsLoading] = useState(false)
  const [jobsRetrying, setJobsRetrying] = useState(false)

  const [publishing, setPublishing] = useState(false)

  const [adPreRoll, setAdPreRoll] = useState(false)
  const [adMidRoll, setAdMidRoll] = useState(false)
  const [adPostRoll, setAdPostRoll] = useState(false)
  const [adTimestamps, setAdTimestamps] = useState('120, 300, 540')
  const [adScenarioId, setAdScenarioId] = useState('')
  const [adBindPreroll, setAdBindPreroll] = useState('')
  const [adBindMidroll, setAdBindMidroll] = useState('')
  const [adBindPostroll, setAdBindPostroll] = useState('')
  const [adCreatives, setAdCreatives] = useState([])
  const [adScenarios, setAdScenarios] = useState([])
  const [creativeName, setCreativeName] = useState('')
  const [pickedAdCreative, setPickedAdCreative] = useState(null)
  const [creativeUploading, setCreativeUploading] = useState(false)
  const [adsSaving, setAdsSaving] = useState(false)

  const [artUrls, setArtUrls] = useState({ poster: null, banner: null, thumbnail: null })
  const [artUploading, setArtUploading] = useState(null)

  const failedWizardJobCount = jobs.filter((j) => j.status === 'failed').length
  const adsRelevant = monetization === 'AVOD' || monetization === 'Hybrid'

  useEffect(() => {
    if (!adsRelevant) {
      adDefaultsApplied.current = false
    }
  }, [adsRelevant])

  const adDefaultsApplied = useRef(false)

  const loadAdCatalog = useCallback(async () => {
    try {
      const [creatives, scenarios, policy] = await Promise.all([
        listAdCreatives(),
        listAdScenarios(),
        fetchAdPolicy().catch(() => null),
      ])
      setAdCreatives(Array.isArray(creatives) ? creatives : [])
      setAdScenarios(Array.isArray(scenarios) ? scenarios : [])
      if (policy?.adsEnabled && !adDefaultsApplied.current) {
        adDefaultsApplied.current = true
        setAdPreRoll(policy.defaultPreRoll !== false)
        setAdMidRoll(policy.defaultMidRoll !== false)
        setAdPostRoll(policy.defaultPostRoll !== false)
        if (policy.defaultMidRollTimestamps) {
          setAdTimestamps(policy.defaultMidRollTimestamps)
        }
        if (policy.defaultScenarioId) {
          setAdScenarioId(policy.defaultScenarioId)
        }
      }
    } catch {
      setAdCreatives([])
      setAdScenarios([])
    }
  }, [])

  const buildAdPatch = () => {
    const midIds = adBindMidroll
      .split(/[,\s]+/)
      .map((s) => s.trim())
      .filter(Boolean)
    const pr = adBindPreroll.trim()
    const po = adBindPostroll.trim()
    return {
      adControls: {
        preRoll: adPreRoll,
        midRoll: adMidRoll,
        postRoll: adPostRoll,
        timestamps: adTimestamps,
      },
      adScenarioId: adScenarioId.trim() || null,
      adCustomBindings:
        !pr && midIds.length === 0 && !po
          ? null
          : {
              prerollCreativeId: pr || null,
              midrollCreativeIds: midIds,
              postrollCreativeId: po || null,
            },
    }
  }

  const buildPayload = () => ({
    title: title.trim() || 'Untitled',
    type,
    genre,
    language,
    region,
    description: description.trim() || undefined,
    releaseDate: releaseDate || undefined,
    tags: parseTags(tags),
    monetization,
    accessType: accessType.trim() || null,
    tvodRentalPrice: tvodRentalPrice.trim() || null,
    tvodPurchasePrice: tvodPurchasePrice.trim() || null,
    status: 'Draft',
  })

  useEffect(() => {
    const next = ACCESS_TYPE_BY_MONETIZATION[monetization]
    if (next) setAccessType(next)
  }, [monetization])

  const fetchJobs = useCallback(async () => {
    if (!created?.id) return
    setJobsLoading(true)
    try {
      const rows = await listPipelineJobs({ contentId: created.id })
      setJobs(Array.isArray(rows) ? rows : [])
    } catch {
      setJobs([])
    } finally {
      setJobsLoading(false)
    }
  }, [created?.id])

  useEffect(() => {
    if (step !== 3 || !created?.id) return
    void loadAdCatalog()
    if (adsRelevant) {
      setAdPreRoll(true)
      setAdMidRoll(true)
    }
  }, [step, created?.id, loadAdCatalog, adsRelevant])

  useEffect(() => {
    if (step !== 4 || !created?.id) return
    void fetchJobs()
    const t = setInterval(() => void fetchJobs(), 2500)
    return () => clearInterval(t)
  }, [step, created?.id, fetchJobs])

  useEffect(() => {
    if (step !== 5 || !created?.id) return
    let cancelled = false
    ;(async () => {
      try {
        const [poster, banner, thumbnail] = await Promise.all([
          getContentAssetUrl(created.id, 'poster'),
          getContentAssetUrl(created.id, 'banner'),
          getContentAssetUrl(created.id, 'thumbnail'),
        ])
        if (cancelled) return
        setArtUrls({
          poster: poster?.url ?? null,
          banner: banner?.url ?? null,
          thumbnail: thumbnail?.url ?? null,
        })
      } catch {
        if (!cancelled) setArtUrls({ poster: null, banner: null, thumbnail: null })
      }
    })()
    return () => {
      cancelled = true
    }
  }, [step, created?.id])

  const createAndContinue = async () => {
    setError(null)
    setSaving(true)
    try {
      const row = await createContent(buildPayload())
      setCreated({ id: row.id, title: row.title ?? (title.trim() || 'Untitled') })
      setSkippedUpload(false)
      setStep(2)
    } catch (e) {
      setError(getApiErrorMessage(e) || 'Could not create content')
    } finally {
      setSaving(false)
    }
  }

  const onRetryAllFailedWizardJobs = async () => {
    if (!created?.id || failedWizardJobCount === 0) return
    setError(null)
    setJobsRetrying(true)
    try {
      await retryFailedPipelineJobsForContent(created.id)
      await fetchJobs()
    } catch (e) {
      setError(getApiErrorMessage(e))
    } finally {
      setJobsRetrying(false)
    }
  }

  const onRetryOneWizardJob = async (jobId) => {
    setError(null)
    setJobsRetrying(true)
    try {
      await retryPipelineJob(jobId)
      await fetchJobs()
    } catch (e) {
      setError(getApiErrorMessage(e))
    } finally {
      setJobsRetrying(false)
    }
  }

  const runUpload = async () => {
    if (!created?.id || !pickedFile) return
    if (pickedFile.size > UPLOAD_MAX_SOURCE_VIDEO_BYTES) {
      setError(`Video is too large (max ${UPLOAD_SOURCE_VIDEO_LIMIT_LABEL}).`)
      return
    }
    setError(null)
    setUploading(true)
    setUploadProgress(0)
    try {
      await uploadContentSource(created.id, pickedFile, {
        onProgress: (f) => setUploadProgress(f),
      })
      setSkippedUpload(false)
      setStep(3)
    } catch (e) {
      setError(
        getApiErrorMessage(e) ||
          'Upload failed. Check the file size and your connection. If it keeps happening, ask your administrator to confirm media storage and your upload permissions.',
      )
    } finally {
      setUploading(false)
      setUploadProgress(0)
    }
  }

  const skipUpload = () => {
    setSkippedUpload(true)
    setStep(3)
  }

  const skipAds = () => {
    setStep(4)
  }

  const saveAdsAndContinue = async () => {
    if (!created?.id) return
    setError(null)
    setAdsSaving(true)
    try {
      await updateContentById(created.id, buildAdPatch())
      setStep(4)
      void fetchJobs()
    } catch (e) {
      setError(getApiErrorMessage(e) || 'Could not save ad settings')
    } finally {
      setAdsSaving(false)
    }
  }

  const onUploadAdCreative = async () => {
    if (!pickedAdCreative) return
    setError(null)
    setCreativeUploading(true)
    try {
      const row = await uploadAdCreative(pickedAdCreative, {
        name: creativeName.trim() || undefined,
      })
      setCreativeName('')
      setPickedAdCreative(null)
      if (adCreativeFileRef.current) adCreativeFileRef.current.value = ''
      await loadAdCatalog()
      if (row?.id && !adBindPreroll) setAdBindPreroll(row.id)
    } catch (e) {
      setError(getApiErrorMessage(e) || 'Ad creative upload failed')
    } finally {
      setCreativeUploading(false)
    }
  }

  const skipProcessing = () => {
    setStep(5)
  }

  const publishFromWizard = async () => {
    if (!created?.id) return
    setError(null)
    setPublishing(true)
    try {
      if (isIndiaCatalogRegion(region)) {
        await upsertContentClassification(created.id, { tier: classificationTier })
      }
      await updateContentById(created.id, {
        publishingStatus: 'Published',
        status: 'Active',
        ageRating: ageRating || undefined,
      })
      navigate('/content')
    } catch (e) {
      setError(getApiErrorMessage(e) || 'Could not publish')
    } finally {
      setPublishing(false)
    }
  }

  const resetWizard = () => {
    setStep(1)
    setCreated(null)
    setSkippedUpload(false)
    setError(null)
    setPickedFile(null)
    setUploadProgress(0)
    setJobs([])
    setArtUrls({ poster: null, banner: null, thumbnail: null })
    setMonetization('SVOD')
    setAccessType('Subscription Only')
    setTvodRentalPrice('')
    setTvodPurchasePrice('')
    setAdPreRoll(false)
    setAdMidRoll(false)
    setAdPostRoll(false)
    setAdTimestamps('120, 300, 540')
    setAdScenarioId('')
    setAdBindPreroll('')
    setAdBindMidroll('')
    setAdBindPostroll('')
    setAdCreatives([])
    setAdScenarios([])
    setCreativeName('')
    setPickedAdCreative(null)
    if (fileInputRef.current) fileInputRef.current.value = ''
    if (adCreativeFileRef.current) adCreativeFileRef.current.value = ''
  }

  const onWizardArtwork = async (kind, event) => {
    const f = event.target.files?.[0]
    event.target.value = ''
    if (!f || !created?.id) return
    if (f.size > UPLOAD_MAX_IMAGE_BYTES) {
      setError(`Image is too large (max ${UPLOAD_IMAGE_LIMIT_LABEL} per file).`)
      return
    }
    setArtUploading(kind)
    setError(null)
    try {
      await uploadContentImageAsset(created.id, kind, f)
      const u = await getContentAssetUrl(created.id, kind)
      setArtUrls((prev) => ({ ...prev, [kind]: u?.url ?? null }))
    } catch (e) {
      setError(getApiErrorMessage(e) || 'Image upload failed')
    } finally {
      setArtUploading(null)
    }
  }

  const exitWizard = () => {
    if (created?.id) navigate(`/content/${created.id}`)
    else navigate('/content')
  }

  const onPickFile = (e) => {
    const f = e.target.files?.[0]
    setPickedFile(f || null)
    setError(null)
  }

  return (
    <div className="create-content-page">
      <section className="page-header-card">
        <div className="page-header-content">
          <div>
            <p className="section-eyebrow">Content management</p>
            <h2 className="page-title">Create content</h2>
            <p className="page-subtitle">Metadata, mezzanine upload, ad promos, pipeline, and artwork.</p>
            <ol className="wizard-stepper" aria-label="Steps">
              {STEPS.map((s) => (
                <li key={s.n} className={`wizard-step ${step === s.n ? 'active' : ''} ${step > s.n ? 'done' : ''}`}>
                  <span className="wizard-step-num">{s.n}</span>
                  <span className="wizard-step-label">{s.label}</span>
                </li>
              ))}
            </ol>
            {error ? (
              <p className="page-subtitle" role="alert" style={{ color: '#f87171', marginTop: '0.75rem' }}>
                {error}
              </p>
            ) : null}
          </div>

          <div className="page-header-actions">
            <button className="secondary-btn" type="button" onClick={exitWizard} disabled={saving || uploading}>
              {created?.id ? 'Exit to title' : 'Cancel'}
            </button>
          </div>
        </div>
      </section>

      {step === 1 ? (
        <div className="create-content-layout">
          <div className="create-main-stack">
            <section className="dashboard-card form-section">
              <div className="section-header">
                <h2>Basic information</h2>
              </div>

              <div className="form-grid-2">
                <div className="form-field full-span">
                  <FieldLabel htmlFor="cc-title" hint={H.create.title}>
                    Title
                  </FieldLabel>
                  <input
                    id="cc-title"
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Enter content title"
                  />
                </div>

                <div className="form-field full-span">
                  <FieldLabel htmlFor="cc-desc" hint={H.create.description}>
                    Short description
                  </FieldLabel>
                  <textarea
                    id="cc-desc"
                    rows="4"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Catalog listing description"
                  />
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-type" hint={H.create.type}>
                    Content type
                  </FieldLabel>
                  <select id="cc-type" value={type} onChange={(e) => setType(e.target.value)}>
                    <option>Movie</option>
                    <option>Series</option>
                    <option>Episode</option>
                    <option>UGC Video</option>
                    <option>Short-form Drama</option>
                  </select>
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-genre" hint={H.create.genre}>
                    Genre
                  </FieldLabel>
                  <select id="cc-genre" value={genre} onChange={(e) => setGenre(e.target.value)}>
                    <option>Drama</option>
                    <option>Romance</option>
                    <option>Sports</option>
                    <option>Documentary</option>
                    <option>Lifestyle</option>
                  </select>
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-lang" hint={H.create.language}>
                    Primary language
                  </FieldLabel>
                  <select id="cc-lang" value={language} onChange={(e) => setLanguage(e.target.value)}>
                    <option>English</option>
                    <option>Hindi</option>
                    <option>Marathi</option>
                    <option>Tamil</option>
                  </select>
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-region" hint={H.create.region}>
                    Region availability
                  </FieldLabel>
                  <select id="cc-region" value={region} onChange={(e) => setRegion(e.target.value)}>
                    <option>Global</option>
                    <option>India</option>
                    <option>SEA</option>
                  </select>
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-release" hint={H.create.releaseDate}>
                    Release date
                  </FieldLabel>
                  <input id="cc-release" type="date" value={releaseDate} onChange={(e) => setReleaseDate(e.target.value)} />
                </div>

                <div className="form-field">
                  <FieldLabel htmlFor="cc-rating" hint={H.create.ageRating}>
                    Age rating
                  </FieldLabel>
                  <select id="cc-rating" value={ageRating} onChange={(e) => setAgeRating(e.target.value)}>
                    <option>U</option>
                    <option>U/A 13+</option>
                    <option>U/A 16+</option>
                    <option>A</option>
                  </select>
                </div>

                <div className="form-field full-span">
                  <FieldLabel htmlFor="cc-tags" hint={H.create.tags}>
                    Tags (comma-separated)
                  </FieldLabel>
                  <input
                    id="cc-tags"
                    type="text"
                    value={tags}
                    onChange={(e) => setTags(e.target.value)}
                    placeholder="drama, premium, india"
                  />
                </div>
              </div>
            </section>

            <section className="dashboard-card form-section">
              <div className="section-header">
                <h2>Monetization</h2>
              </div>
              <div className="form-grid-2">
                <div className="form-field">
                  <FieldLabel htmlFor="cc-mon" hint={H.create.monetization}>
                    Model
                  </FieldLabel>
                  <select id="cc-mon" value={monetization} onChange={(e) => setMonetization(e.target.value)}>
                    <option>SVOD</option>
                    <option>TVOD</option>
                    <option>AVOD</option>
                    <option>Hybrid</option>
                  </select>
                </div>
                <div className="form-field">
                  <FieldLabel htmlFor="cc-access" hint={H.create.accessType}>
                    Access type
                  </FieldLabel>
                  <select id="cc-access" value={accessType} onChange={(e) => setAccessType(e.target.value)}>
                    <option value="Free">Free</option>
                    <option value="Subscription Only">Subscription only</option>
                    <option value="Rental">Rental</option>
                    <option value="Purchase">Purchase</option>
                  </select>
                </div>
                <div className="form-field">
                  <FieldLabel htmlFor="cc-rental" hint={H.create.rentalPrice}>
                    Rental price
                  </FieldLabel>
                  <input
                    id="cc-rental"
                    type="text"
                    value={tvodRentalPrice}
                    onChange={(e) => setTvodRentalPrice(e.target.value)}
                    placeholder="e.g. ₹199 or $4.99"
                  />
                </div>
                <div className="form-field">
                  <FieldLabel htmlFor="cc-purchase" hint={H.create.purchasePrice}>
                    Purchase price
                  </FieldLabel>
                  <input
                    id="cc-purchase"
                    type="text"
                    value={tvodPurchasePrice}
                    onChange={(e) => setTvodPurchasePrice(e.target.value)}
                    placeholder="e.g. ₹499 or $12.99"
                  />
                </div>
              </div>
              <p className="page-subtitle" style={{ marginTop: '0.75rem' }}>
                Access type updates when you change the model; you can override it anytime. Prices apply when you offer
                rental or purchase.
              </p>
            </section>
          </div>

          <aside className="create-side-panel">
            <section className="dashboard-card side-panel-card">
              <div className="section-header">
                <h2>Next steps</h2>
              </div>
              <p className="page-subtitle">You can add a video in the next step or later from the title page.</p>
              {isIndiaCatalogRegion(region) ? (
                <div className="form-field" style={{ marginTop: '1rem' }}>
                  <FieldLabel htmlFor="cc-india-tier" hint={H.create.indiaTier}>
                    India rating tier (used if you publish from the last step)
                  </FieldLabel>
                  <select
                    id="cc-india-tier"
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
              ) : null}
            </section>
          </aside>
        </div>
      ) : null}

      {step === 2 && created ? (
        <section className="dashboard-card form-section wizard-panel">
          <div className="section-header">
            <h2>Upload source file</h2>
          </div>
          <p className="page-subtitle">
            <strong>{created.title}</strong> · <span className="mono-badge">{created.id}</span> · Max{' '}
            <strong>{UPLOAD_SOURCE_VIDEO_LIMIT_LABEL}</strong>
          </p>
          <p className="page-subtitle">
            <FieldLabel hint={H.create.sourceFile}>Source video</FieldLabel> — required to start ingest and packaging.
          </p>
          <div className="wizard-upload-zone">
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,.mp4,.mov,.m4v,.webm,.mkv"
              onChange={onPickFile}
              className="wizard-file-input"
              id="wizard-source-file"
            />
            <label htmlFor="wizard-source-file" className="wizard-file-label" title={H.create.sourceFile}>
              {pickedFile ? pickedFile.name : 'Choose video file'}
            </label>
          </div>
          {uploading ? (
            <>
              <div className="wizard-progress-wrap" aria-hidden>
                <div className="wizard-progress-bar" style={{ width: `${Math.round(uploadProgress * 100)}%` }} />
              </div>
              <p className="page-subtitle" style={{ marginTop: '10px' }}>
                Uploading… {Math.round(uploadProgress * 100)}%
              </p>
            </>
          ) : null}
        </section>
      ) : null}

      {step === 3 && created ? (
        <section className="dashboard-card form-section wizard-panel">
          <div className="section-header">
            <h2>Ads for this title</h2>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }} title={H.create.adsStep}>
            Upload promo MP4s and bind pre/mid/post-roll to this title before processing. Tenant-wide creative
            library: <Link to="/ads">Advertising</Link>.
          </p>
          {!adsRelevant ? (
            <p className="page-subtitle">
              Monetization is <strong>{monetization}</strong> — ads are optional; use AVOD or Hybrid in step 1 for
              ad-supported playback.
            </p>
          ) : null}

          <div className="form-grid-2" style={{ marginTop: '1rem' }}>
            <div className="form-field full-span">
              <FieldLabel hint={H.create.adCreativeName}>Upload new promo (MP4)</FieldLabel>
              <div className="form-grid-2">
                <input
                  type="text"
                  value={creativeName}
                  onChange={(e) => setCreativeName(e.target.value)}
                  placeholder="e.g. Brand promo 15s"
                />
                <input
                  ref={adCreativeFileRef}
                  type="file"
                  accept="video/*,.mp4"
                  onChange={(e) => setPickedAdCreative(e.target.files?.[0] ?? null)}
                />
              </div>
              <button
                type="button"
                className="secondary-btn"
                style={{ marginTop: '0.5rem' }}
                disabled={creativeUploading || !pickedAdCreative}
                onClick={() => void onUploadAdCreative()}
              >
                {creativeUploading ? 'Uploading…' : 'Upload creative'}
              </button>
            </div>

            <div className="form-field full-span">
              <FieldLabel hint={H.detail.adScenario}>Ad scenario</FieldLabel>
              <select value={adScenarioId} onChange={(e) => setAdScenarioId(e.target.value)}>
                <option value="">— None —</option>
                {adScenarios.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.title}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field full-span">
              <FieldLabel hint="Enable which ad break types apply when this title plays.">Ad breaks</FieldLabel>
              <div className="inline-checkbox-row">
                <label className="checkbox-row" title={H.detail.adPreRoll}>
                  <input type="checkbox" checked={adPreRoll} onChange={(e) => setAdPreRoll(e.target.checked)} />
                  <span>Pre-roll</span>
                </label>
                <label className="checkbox-row" title={H.detail.adMidRoll}>
                  <input type="checkbox" checked={adMidRoll} onChange={(e) => setAdMidRoll(e.target.checked)} />
                  <span>Mid-roll</span>
                </label>
                <label className="checkbox-row" title={H.detail.adPostRoll}>
                  <input type="checkbox" checked={adPostRoll} onChange={(e) => setAdPostRoll(e.target.checked)} />
                  <span>Post-roll</span>
                </label>
              </div>
            </div>

            <div className="form-field full-span">
              <FieldLabel hint={H.detail.adTimestamps}>Mid-roll timestamps (seconds)</FieldLabel>
              <input
                type="text"
                value={adTimestamps}
                onChange={(e) => setAdTimestamps(e.target.value)}
                placeholder="120, 300, 540"
              />
            </div>

            <div className="form-field">
              <FieldLabel hint={H.detail.adPreRollUpload}>Pre-roll creative</FieldLabel>
              <select value={adBindPreroll} onChange={(e) => setAdBindPreroll(e.target.value)}>
                <option value="">— None —</option>
                {adCreatives.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field">
              <FieldLabel hint={H.detail.adPostRollUpload}>Post-roll creative</FieldLabel>
              <select value={adBindPostroll} onChange={(e) => setAdBindPostroll(e.target.value)}>
                <option value="">— None —</option>
                {adCreatives.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-field full-span">
              <FieldLabel hint={H.detail.adMidRollUpload}>Mid-roll creative IDs (cue order)</FieldLabel>
              <input
                type="text"
                value={adBindMidroll}
                onChange={(e) => setAdBindMidroll(e.target.value)}
                placeholder={adCreatives.map((c) => c.id).join(', ') || 'Upload creatives first'}
              />
              {adCreatives.length > 0 ? (
                <p className="page-subtitle" style={{ marginTop: 6, fontSize: 12 }}>
                  Available: {adCreatives.map((c) => `${c.name} (${c.id})`).join(' · ')}
                </p>
              ) : null}
            </div>
          </div>
        </section>
      ) : null}

      {step === 4 && created ? (
        <section className="dashboard-card form-section wizard-panel">
          <div className="section-header">
            <h2>Processing</h2>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <button
                type="button"
                className="secondary-btn"
                disabled={jobsRetrying || jobsLoading || failedWizardJobCount === 0}
                onClick={() => void onRetryAllFailedWizardJobs()}
              >
                {jobsRetrying ? 'Retrying…' : `Retry all failed (${failedWizardJobCount})`}
              </button>
              <button type="button" className="text-action" onClick={() => void fetchJobs()} disabled={jobsLoading}>
                {jobsLoading ? 'Refreshing…' : 'Refresh'}
              </button>
            </div>
          </div>
          <LiveVodQueueControls
            contentId={created.id}
            onQueued={fetchJobs}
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
                {jobs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="page-subtitle">
                      No jobs yet for this title.
                    </td>
                  </tr>
                ) : (
                  jobs.map((j) => {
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
                        {j.error || ''}
                      </td>
                      <td>
                        {j.status === 'failed' ? (
                          <button
                            type="button"
                            className="text-action"
                            disabled={jobsRetrying}
                            onClick={() => void onRetryOneWizardJob(j.id)}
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
      ) : null}

      {step === 5 && created ? (
        <section className="dashboard-card form-section wizard-panel">
          <div className="section-header">
            <h2>You&apos;re set</h2>
          </div>
          <p className="page-subtitle">
            {skippedUpload ? 'You can add a video anytime from the title page.' : 'Video received.'}
            {adsRelevant ? ' Ad breaks and creatives were saved on this title.' : ''}
          </p>
          <ul className="simple-list" style={{ marginTop: '1rem' }}>
            <li>
              Title ID: <span className="mono-badge">{created.id}</span>
            </li>
          </ul>
          <p className="page-subtitle" style={{ marginTop: '1rem' }}>
            Edit ads anytime under{' '}
            <Link className="text-action" to={`/content/${created.id}#monetization-ads`}>
              Monetization &amp; access
            </Link>{' '}
            or preview cues in <strong>Ad playback</strong> on the title page.
          </p>

          <div className="section-header" style={{ marginTop: '1.5rem' }}>
            <h2 style={{ fontSize: '1.1rem' }}>Artwork (optional)</h2>
          </div>
          <p className="page-subtitle" style={{ marginTop: 0 }}>
            Images max <strong>{UPLOAD_IMAGE_LIMIT_LABEL}</strong> each.
          </p>
          <div className="artwork-grid" style={{ marginTop: '1rem' }}>
            <div className="upload-tile">
              <div className="upload-preview poster-preview">
                {artUrls.poster ? <img src={artUrls.poster} alt="" /> : null}
              </div>
              <div className="upload-meta">
                <h4>Poster</h4>
                <p>Shown on the details header and browse surfaces.</p>
              </div>
              <input
                ref={posterRef}
                type="file"
                accept="image/*"
                className="wizard-file-input"
                id="wizard-poster-file"
                onChange={(e) => void onWizardArtwork('poster', e)}
              />
              <button
                type="button"
                className="secondary-btn"
                disabled={artUploading === 'poster'}
                onClick={() => posterRef.current?.click()}
              >
                {artUploading === 'poster' ? 'Uploading…' : 'Upload poster'}
              </button>
            </div>
            <div className="upload-tile">
              <div className="upload-preview thumbnail-preview">
                {artUrls.thumbnail ? <img src={artUrls.thumbnail} alt="" /> : null}
              </div>
              <div className="upload-meta">
                <h4>Thumbnail</h4>
                <p>Used in the content library row and grids.</p>
              </div>
              <input
                ref={thumbRef}
                type="file"
                accept="image/*"
                className="wizard-file-input"
                id="wizard-thumb-file"
                onChange={(e) => void onWizardArtwork('thumbnail', e)}
              />
              <button
                type="button"
                className="secondary-btn"
                disabled={artUploading === 'thumbnail'}
                onClick={() => thumbRef.current?.click()}
              >
                {artUploading === 'thumbnail' ? 'Uploading…' : 'Upload thumbnail'}
              </button>
            </div>
            <div className="upload-tile">
              <div className="upload-preview banner-preview">
                {artUrls.banner ? <img src={artUrls.banner} alt="" /> : null}
              </div>
              <div className="upload-meta">
                <h4>Banner</h4>
                <p>Hero and campaign placements.</p>
              </div>
              <input
                ref={bannerRef}
                type="file"
                accept="image/*"
                className="wizard-file-input"
                id="wizard-banner-file"
                onChange={(e) => void onWizardArtwork('banner', e)}
              />
              <button
                type="button"
                className="secondary-btn"
                disabled={artUploading === 'banner'}
                onClick={() => bannerRef.current?.click()}
              >
                {artUploading === 'banner' ? 'Uploading…' : 'Upload banner'}
              </button>
            </div>
          </div>

          <div className="wizard-finish-actions">
            <button type="button" className="primary-btn" onClick={() => navigate(`/content/${created.id}`)}>
              Open content details
            </button>
            <button type="button" className="secondary-btn" onClick={() => void publishFromWizard()} disabled={publishing}>
              {publishing ? 'Publishing…' : 'Publish to catalog'}
            </button>
            <button type="button" className="secondary-btn" onClick={resetWizard}>
              Create another title
            </button>
          </div>
        </section>
      ) : null}

      <section className="sticky-action-bar">
        <div className="sticky-action-left">
          <span className={`sticky-status-dot ${step === 5 ? 'success-dot' : ''}`} />
          <span>
            {step === 1 && (saving ? 'Creating…' : 'Step 1 — Basics')}
            {step === 2 && (uploading ? 'Uploading…' : 'Step 2 — Source')}
            {step === 3 && (adsSaving ? 'Saving ads…' : 'Step 3 — Ads')}
            {step === 4 && 'Step 4 — Processing'}
            {step === 5 && 'Step 5 — Done'}
          </span>
        </div>
        <div className="sticky-action-right">
          {step === 1 ? (
            <>
              <button className="secondary-btn" type="button" onClick={() => navigate('/content')} disabled={saving}>
                Cancel
              </button>
              <button className="primary-btn" type="button" onClick={() => void createAndContinue()} disabled={saving}>
                {saving ? 'Creating…' : 'Create & continue'}
              </button>
            </>
          ) : null}
          {step === 2 ? (
            <>
              <button className="secondary-btn" type="button" onClick={skipUpload} disabled={uploading}>
                Skip upload
              </button>
              <button
                className="primary-btn"
                type="button"
                onClick={() => void runUpload()}
                disabled={uploading || !pickedFile}
              >
                {uploading ? 'Uploading…' : 'Upload & continue'}
              </button>
            </>
          ) : null}
          {step === 3 ? (
            <>
              <button className="secondary-btn" type="button" onClick={skipAds} disabled={adsSaving}>
                Skip ads
              </button>
              <button
                className="primary-btn"
                type="button"
                onClick={() => void saveAdsAndContinue()}
                disabled={adsSaving}
              >
                {adsSaving ? 'Saving…' : 'Save ads & continue'}
              </button>
            </>
          ) : null}
          {step === 4 ? (
            <>
              <button className="secondary-btn" type="button" onClick={skipProcessing}>
                Skip to finish
              </button>
              <button className="primary-btn" type="button" onClick={() => setStep(5)}>
                Continue to finish
              </button>
            </>
          ) : null}
          {step === 5 ? (
            <button className="secondary-btn" type="button" onClick={() => navigate('/content')}>
              Back to library
            </button>
          ) : null}
        </div>
      </section>
    </div>
  )
}
