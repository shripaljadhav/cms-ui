/**
 * Builds a deterministic ad cue plan from CMS metadata.
 * CSAI: players fetch `vastUrl` and/or play `customPlaybackUrl` (presigned at read time).
 * SSAI: stitchers use offsets; house MP4s are usually client-side unless you re-mux.
 */

export type AdCueType = 'preroll' | 'midroll' | 'postroll'

export interface AdCue {
  id: string
  type: AdCueType
  offsetSec: number
  vastUrl: string | null
  /** Bound uploaded creative (tenant AdCreative.id); presigned URL added at API read time. */
  customCreativeId: string | null
  customPlaybackUrl?: string | null
}

export interface AdBreakPlan {
  schemaVersion: 1
  generatedAt: string
  contentId: string
  sourceDurationSec: number | null
  delivery: {
    mode: 'CSAI' | 'SSAI'
    adServerLabel: string | null
    ssaiProperty: string | null
    breakStyle: string | null
  }
  scenario: { id: string | null; title: string | null; vastTemplateConfigured: boolean }
  cues: AdCue[]
  notes: string[]
  targetingKeys?: { key: string; value: string; scope: string }[]
  policy?: {
    adsEnabled: boolean
    genreBlacklistEnforced: boolean
    genreBlocked: boolean
    vastVersion: string | null
  }
}

function substituteVastTemplate(
  template: string | null | undefined,
  ctx: { contentId: string; offsetSec: number; breakType: AdCueType },
): string | null {
  const t = template?.trim()
  if (!t) return null
  return t
    .replace(/\{\{contentId\}\}/g, encodeURIComponent(ctx.contentId))
    .replace(/\{\{offsetSec\}\}/g, String(Math.round(ctx.offsetSec)))
    .replace(/\{\{breakType\}\}/g, encodeURIComponent(ctx.breakType))
}

function parseMidrollTimestamps(raw: unknown): number[] {
  if (typeof raw !== 'string' || !raw.trim()) return []
  return raw
    .split(/[,\s]+/)
    .map((s) => parseFloat(s.trim()))
    .filter((n) => Number.isFinite(n) && n >= 0)
}

export function parseAdCustomBindings(raw: unknown): {
  prerollCreativeId: string | null
  midrollCreativeIds: string[]
  postrollCreativeId: string | null
} {
  if (!raw || typeof raw !== 'object') {
    return { prerollCreativeId: null, midrollCreativeIds: [], postrollCreativeId: null }
  }
  const o = raw as Record<string, unknown>
  const pr = typeof o.prerollCreativeId === 'string' && o.prerollCreativeId.trim() ? o.prerollCreativeId.trim() : null
  const po = typeof o.postrollCreativeId === 'string' && o.postrollCreativeId.trim() ? o.postrollCreativeId.trim() : null
  const mid = Array.isArray(o.midrollCreativeIds)
    ? o.midrollCreativeIds.filter((x): x is string => typeof x === 'string' && x.trim().length > 0).map((s) => s.trim())
    : []
  return { prerollCreativeId: pr, midrollCreativeIds: mid, postrollCreativeId: po }
}

/** Collect unique creative IDs from bindings for validation. */
export function collectCreativeIdsFromBindings(raw: unknown): string[] {
  const b = parseAdCustomBindings(raw)
  const ids = [...b.midrollCreativeIds]
  if (b.prerollCreativeId) ids.push(b.prerollCreativeId)
  if (b.postrollCreativeId) ids.push(b.postrollCreativeId)
  return [...new Set(ids)]
}

function extractDurationSec(processing: unknown): number | null {
  if (!processing || typeof processing !== 'object') return null
  const d = (processing as Record<string, unknown>).durationSec
  return typeof d === 'number' && Number.isFinite(d) ? d : null
}

export { extractDurationSec }

function normalizeGenre(g: string | null | undefined): string {
  return (g ?? '').trim().toLowerCase()
}

function resolveAdControls(
  raw: unknown,
  defaults?: { preRoll: boolean; midRoll: boolean; postRoll: boolean; timestamps: string },
): { preRoll: boolean; midRoll: boolean; postRoll: boolean; timestamps: string } {
  const o =
    raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : ({} as Record<string, unknown>)
  const hasExplicit =
    'preRoll' in o || 'midRoll' in o || 'postRoll' in o || 'timestamps' in o
  const base = hasExplicit
    ? {
        preRoll: Boolean(o.preRoll),
        midRoll: Boolean(o.midRoll),
        postRoll: Boolean(o.postRoll),
        timestamps: typeof o.timestamps === 'string' ? o.timestamps : '',
      }
    : defaults
      ? { ...defaults }
      : { preRoll: false, midRoll: false, postRoll: false, timestamps: '' }
  if (!hasExplicit && defaults) return base
  return {
    preRoll: typeof o.preRoll === 'boolean' ? o.preRoll : (defaults?.preRoll ?? false),
    midRoll: typeof o.midRoll === 'boolean' ? o.midRoll : (defaults?.midRoll ?? false),
    postRoll: typeof o.postRoll === 'boolean' ? o.postRoll : (defaults?.postRoll ?? false),
    timestamps:
      typeof o.timestamps === 'string' && o.timestamps.trim()
        ? o.timestamps
        : (defaults?.timestamps ?? ''),
  }
}

function emptyPlanShell(input: {
  contentId: string
  durationSec: number | null
  adScenario: { id: string; title: string; vastEndpointTemplate: string | null } | null
  ssaiConfig: { property: string; adServer: string; breakStyle: string; status?: string } | null
  notes: string[]
  targetingKeys?: { key: string; value: string; scope: string }[]
  policy?: AdBreakPlan['policy']
}): AdBreakPlan {
  const mode: 'CSAI' | 'SSAI' = input.ssaiConfig ? 'SSAI' : 'CSAI'
  const template = input.adScenario?.vastEndpointTemplate ?? null
  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    contentId: input.contentId,
    sourceDurationSec: input.durationSec,
    delivery: {
      mode,
      adServerLabel: input.ssaiConfig?.adServer ?? null,
      ssaiProperty: input.ssaiConfig?.property ?? null,
      breakStyle: input.ssaiConfig?.breakStyle ?? null,
    },
    scenario: {
      id: input.adScenario?.id ?? null,
      title: input.adScenario?.title ?? null,
      vastTemplateConfigured: Boolean(template?.trim()),
    },
    cues: [],
    notes: input.notes,
    targetingKeys: input.targetingKeys,
    policy: input.policy,
  }
}

export function buildAdBreakPlan(input: {
  contentId: string
  genre?: string | null
  adControls: unknown
  adCustomBindings?: unknown
  adScenario: { id: string; title: string; vastEndpointTemplate: string | null } | null
  ssaiConfig: { property: string; adServer: string; breakStyle: string; status?: string } | null
  durationSec: number | null
  adsEnabled?: boolean
  genreBlacklist?: string[]
  genreBlacklistEnforced?: boolean
  policyDefaults?: { preRoll: boolean; midRoll: boolean; postRoll: boolean; timestamps: string }
  targetingKeys?: { key: string; value: string; scope: string }[]
  vastVersion?: string | null
}): AdBreakPlan {
  const policyMeta = {
    adsEnabled: input.adsEnabled !== false,
    genreBlacklistEnforced: input.genreBlacklistEnforced !== false,
    genreBlocked: false,
    vastVersion: input.vastVersion ?? null,
  }

  if (input.adsEnabled === false) {
    return emptyPlanShell({
      ...input,
      notes: [
        'Tenant ad master switch is off — no ad cues are generated for playback or packaging.',
      ],
      targetingKeys: input.targetingKeys,
      policy: { ...policyMeta, adsEnabled: false },
    })
  }

  const genreNorm = normalizeGenre(input.genre)
  const blacklist = (input.genreBlacklist ?? []).map((g) => g.trim().toLowerCase()).filter(Boolean)
  if (
    input.genreBlacklistEnforced !== false &&
    genreNorm &&
    blacklist.includes(genreNorm)
  ) {
    return emptyPlanShell({
      ...input,
      notes: [
        `Genre "${input.genre}" is on the tenant blacklist — ad delivery is blocked for this title.`,
      ],
      targetingKeys: input.targetingKeys,
      policy: { ...policyMeta, genreBlocked: true },
    })
  }

  const ac = resolveAdControls(input.adControls, input.policyDefaults)

  const bind = parseAdCustomBindings(input.adCustomBindings)
  const hasCustom =
    Boolean(bind.prerollCreativeId) || bind.midrollCreativeIds.length > 0 || Boolean(bind.postrollCreativeId)

  const notes: string[] = []
  const template = input.adScenario?.vastEndpointTemplate ?? null
  const hasTemplate = Boolean(template?.trim())

  if (!hasTemplate && !hasCustom) {
    notes.push(
      'No ad scenario URL and no promo videos are set. Add an ad scenario in Ad configuration and/or assign uploaded videos above.',
    )
  } else if (!hasTemplate && hasCustom) {
    notes.push('Only promo videos are assigned. Add an ad scenario if you also need placements from your ad server.')
  }

  if (input.durationSec == null) {
    notes.push(
      'Video length is not confirmed yet. Finish media processing so post-roll timing and checks can run.',
    )
  }

  const cues: AdCue[] = []
  let cueIdx = 0
  const mkId = (type: AdCueType) => `${input.contentId}-${type}-${cueIdx++}`
  const mkVast = (offsetSec: number, breakType: AdCueType) =>
    substituteVastTemplate(template, { contentId: input.contentId, offsetSec, breakType })

  let midIdx = 0
  if (ac.preRoll) {
    cues.push({
      id: mkId('preroll'),
      type: 'preroll',
      offsetSec: 0,
      vastUrl: mkVast(0, 'preroll'),
      customCreativeId: bind.prerollCreativeId,
    })
  }

  if (ac.midRoll) {
    const stamps = parseMidrollTimestamps(ac.timestamps)
    if (stamps.length === 0) {
      notes.push('Mid-roll is on but no timestamps are set. Add comma-separated offsets in seconds (e.g. 120, 300).')
    }
    for (const off of stamps) {
      const d = input.durationSec
      if (d != null && off > d) {
        notes.push(`Mid-roll at ${off}s is after the video length (${d}s). The player may skip this cue.`)
      }
      const creativeId =
        bind.midrollCreativeIds[midIdx] ??
        bind.midrollCreativeIds[0] ??
        null
      midIdx += 1
      cues.push({
        id: mkId('midroll'),
        type: 'midroll',
        offsetSec: off,
        vastUrl: mkVast(off, 'midroll'),
        customCreativeId: creativeId,
      })
    }
  }

  if (ac.postRoll && input.durationSec != null) {
    cues.push({
      id: mkId('postroll'),
      type: 'postroll',
      offsetSec: input.durationSec,
      vastUrl: mkVast(input.durationSec, 'postroll'),
      customCreativeId: bind.postrollCreativeId,
    })
  } else if (ac.postRoll && input.durationSec == null) {
    notes.push('Post-roll is on but video length is unknown. Finish processing to set the correct timing.')
  }

  const mode: 'CSAI' | 'SSAI' = input.ssaiConfig ? 'SSAI' : 'CSAI'
  if (mode === 'SSAI') {
    notes.push(
      'Server-side ad breaks (SSAI) use stream markers. Promo videos usually still play in the app unless your workflow stitches them.',
    )
  } else {
    notes.push('App-side ads (CSAI): promo videos play directly, or the app requests ads from your scenario URL when set.')
  }

  if (input.targetingKeys?.length) {
    notes.push(
      `Targeting keys (${input.targetingKeys.length}) are attached for ad-server macros — see plan.targetingKeys.`,
    )
  }

  return {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    contentId: input.contentId,
    sourceDurationSec: input.durationSec,
    delivery: {
      mode,
      adServerLabel: input.ssaiConfig?.adServer ?? null,
      ssaiProperty: input.ssaiConfig?.property ?? null,
      breakStyle: input.ssaiConfig?.breakStyle ?? null,
    },
    scenario: {
      id: input.adScenario?.id ?? null,
      title: input.adScenario?.title ?? null,
      vastTemplateConfigured: hasTemplate,
    },
    cues,
    notes,
    targetingKeys: input.targetingKeys,
    policy: policyMeta,
  }
}
