import { Injectable, NotFoundException } from '@nestjs/common'
import { CDNProvider, CDNRoutingRule, Content, ContentClassification, DrmPolicy } from '@prisma/client'
import { PrismaService } from '../prisma/prisma.service'

const EU_COUNTRIES = new Set([
  'AT',
  'BE',
  'BG',
  'HR',
  'CY',
  'CZ',
  'DK',
  'EE',
  'FI',
  'FR',
  'DE',
  'GR',
  'HU',
  'IE',
  'IT',
  'LV',
  'LT',
  'LU',
  'MT',
  'NL',
  'PL',
  'PT',
  'RO',
  'SK',
  'SI',
  'ES',
  'SE',
])

export type PlaybackEvaluationContext = {
  country: string
  vpn: boolean
  deviceType?: string
  userTier?: 'free' | 'subscriber'
  /** Subscription plan name — matched against entitlement matrix rows (same string as plan catalog). */
  plan?: string
  /** When false and title requires parental lock, decision includes lock requirement (FR-IND-03 surface). */
  parentalUnlocked?: boolean
}

export type PlaybackAppliedRule = {
  layer: 'geo' | 'rights' | 'entitlement' | 'parental' | 'cdn' | 'drm'
  ruleId?: string
  label: string
  detail?: string
}

export type PlaybackDecisionResponse = {
  version: '1'
  allow: boolean
  reason: string
  appliedRules: PlaybackAppliedRule[]
  remediationHints: string[]
  entitlement: null | {
    plan: string
    ruleId: string
    regions: string
    devices: string
    access: string
  }
  drmPolicies: Pick<DrmPolicy, 'id' | 'label' | 'devices' | 'policy' | 'status'>[]
  delivery: {
    cdnProviderId: string | null
    cdnProviderName: string | null
    source: 'title_override' | 'routing_rule' | 'default_active_provider'
  }
  classification: null | {
    tier: string
    parentalLockRequired: boolean
  }
  content: Pick<Content, 'id' | 'title' | 'type' | 'region'>
}

@Injectable()
export class PlaybackEvaluationService {
  constructor(private readonly prisma: PrismaService) {}

  private geoActionDenies(action: string): boolean {
    const a = action.toLowerCase()
    return a.includes('deny') || a.includes('block')
  }

  private geoRuleMatches(match: string, country: string): boolean {
    const m = match.trim()
    const cc = country.trim().toUpperCase()
    if (!m) return false
    if (/^(\*|GLOBAL)$/i.test(m)) return true
    if (/EU|EUROPE|EU RESIDENCY/i.test(m)) return EU_COUNTRIES.has(cc)
    if (/\bUS\b|USA/i.test(m) && !/GEO\s*=/i.test(m)) return cc === 'US'

    const geoEq = m.match(/^Geo\s*=\s*(.+)$/i)
    if (geoEq) {
      const codes = geoEq[1]
        .split(/[,;\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter((s) => /^[A-Z]{2}$/.test(s))
      if (codes.length) return codes.includes(cc)
    }

    const geoList = m.match(/^Geo\s+([A-Z]{2}(?:\s*,\s*[A-Z]{2})*)$/i)
    if (geoList) {
      const codes = geoList[1].split(/\s*,\s*/).map((s) => s.trim().toUpperCase())
      return codes.includes(cc)
    }

    if (/GLOBAL/i.test(m) && !/GEO\s*=/i.test(m)) return true
    return m.toUpperCase().includes(cc)
  }

  private vpnPolicyBlocks(vpnField: string, isVpn: boolean): boolean {
    if (!isVpn) return false
    const v = vpnField.toLowerCase()
    return v.includes('block')
  }

  private vpnPolicyWarns(vpnField: string, isVpn: boolean): boolean {
    if (!isVpn) return false
    const v = vpnField.toLowerCase()
    return v.includes('warn') || v.includes('soft')
  }

  private tierRequiresParentalLock(tier: string | undefined): boolean {
    if (!tier) return false
    return ['UA13', 'UA16', 'A'].includes(tier)
  }

  private routingConditionsMatch(
    conditions: unknown,
    ctx: PlaybackEvaluationContext,
    contentTypeBucket: 'vod' | 'live',
  ): boolean {
    if (conditions == null || typeof conditions !== 'object' || Array.isArray(conditions)) return true
    const c = conditions as Record<string, unknown>
    if (typeof c.geo === 'string' && c.geo !== '*' && c.geo.toUpperCase() !== 'GLOBAL') {
      if (c.geo.toUpperCase() !== ctx.country.toUpperCase()) return false
    }
    if (typeof c.deviceType === 'string' && ctx.deviceType) {
      if (c.deviceType.toLowerCase() !== ctx.deviceType.toLowerCase()) return false
    }
    if (typeof c.contentType === 'string') {
      const want = c.contentType.toLowerCase()
      if (want === 'vod' && contentTypeBucket !== 'vod') return false
      if (want === 'live' && contentTypeBucket !== 'live') return false
    }
    if (typeof c.userTier === 'string' && ctx.userTier) {
      if (c.userTier.toLowerCase() !== ctx.userTier) return false
    }
    return true
  }

  private contentTypeBucket(content: Content): 'vod' | 'live' {
    const t = (content.type || '').toLowerCase()
    if (t.includes('live') || t.includes('linear') || t.includes('channel')) return 'live'
    return 'vod'
  }

  private entitlementRegionMatches(regions: string, country: string): boolean {
    const cc = country.trim().toUpperCase()
    const raw = regions.trim()
    if (!raw) return false
    const lower = raw.toLowerCase()
    if (lower === 'global' || lower.includes('global')) return true
    if (/\bIN\b|\(IN\)|india/i.test(raw) && cc === 'IN') return true
    if (/\bUS\b|\(US\)|\bUSA\b/i.test(raw) && cc === 'US') return true
    if (/\bSG\b|singapore/i.test(raw) && cc === 'SG') return true
    if (/EU|europe/i.test(raw) && EU_COUNTRIES.has(cc)) return true
    if (raw.toUpperCase() === cc) return true
    return raw.toUpperCase().includes(cc)
  }

  private entitlementDeviceMatches(devices: string, deviceType?: string): boolean {
    if (!deviceType?.trim()) return true
    const d = deviceType.trim().toLowerCase()
    const field = devices.toLowerCase()
    if (field.includes('per purchase')) return true
    if (field.includes('stream')) return true
    return field.includes(d)
  }

  private monetizationLooksAvod(monetization: string | null | undefined): boolean {
    const m = (monetization || '').toLowerCase()
    return m.includes('avod') || m.includes('free') || m.includes('ad-supported')
  }

  private async evaluateEntitlement(
    tenantId: string,
    content: Content,
    ctx: PlaybackEvaluationContext,
    appliedRules: PlaybackAppliedRule[],
    remediationHints: string[],
  ): Promise<{
    allow: boolean
    reason?: string
    entitlement: PlaybackDecisionResponse['entitlement']
  }> {
    const planName = ctx.plan?.trim()
    const tier = ctx.userTier
    const rules = await this.prisma.entitlementRule.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
    })

    if (tier === 'free' && !planName) {
      if (this.monetizationLooksAvod(content.monetization)) {
        appliedRules.push({
          layer: 'entitlement',
          label: 'AVOD / free tier',
          detail: 'Title monetization allows ad-supported playback without a paid plan',
        })
        return { allow: true, entitlement: null }
      }
      appliedRules.push({
        layer: 'entitlement',
        label: 'Paid entitlement required',
        detail: 'Free tier cannot play SVOD-only titles without a matching plan rule',
      })
      remediationHints.push('Subscribe to a plan with an entitlement row for this region, or switch preview to subscriber + plan.')
      return { allow: false, reason: 'entitlement_free_tier', entitlement: null }
    }

    if (tier === 'subscriber' && !planName) {
      appliedRules.push({
        layer: 'entitlement',
        label: 'Plan required',
        detail: 'Subscriber preview needs a subscription plan from the entitlement matrix',
      })
      remediationHints.push('Pick a plan in playback preview (must match a plan name in Subscriptions).')
      return { allow: false, reason: 'entitlement_plan_required', entitlement: null }
    }

    if (!planName) {
      return { allow: true, entitlement: null }
    }

    const planNorm = planName.toLowerCase()
    const candidates = rules.filter((r) => r.plan.trim().toLowerCase() === planNorm)
    if (candidates.length === 0) {
      appliedRules.push({
        layer: 'entitlement',
        label: 'No entitlement rules',
        detail: `No matrix rows for plan “${planName}”`,
      })
      remediationHints.push('Add an entitlement row for this plan and region under Subscriptions.')
      return { allow: false, reason: 'entitlement_no_rules', entitlement: null }
    }

    const matched = candidates.find(
      (r) =>
        this.entitlementRegionMatches(r.regions, ctx.country) &&
        this.entitlementDeviceMatches(r.devices, ctx.deviceType),
    )

    if (!matched) {
      appliedRules.push({
        layer: 'entitlement',
        label: 'Entitlement mismatch',
        detail: `Plan “${planName}” has no row for country ${ctx.country}${ctx.deviceType ? ` / device ${ctx.deviceType}` : ''}`,
      })
      remediationHints.push('Add or adjust an entitlement row for this plan and region in Subscriptions.')
      return { allow: false, reason: 'entitlement_region', entitlement: null }
    }

    appliedRules.push({
      layer: 'entitlement',
      ruleId: matched.id,
      label: `Entitlement · ${matched.plan}`,
      detail: `${matched.regions} · ${matched.access}`,
    })

    return {
      allow: true,
      entitlement: {
        plan: matched.plan,
        ruleId: matched.id,
        regions: matched.regions,
        devices: matched.devices,
        access: matched.access,
      },
    }
  }

  async evaluate(tenantKey: string, contentId: string, ctx: PlaybackEvaluationContext): Promise<PlaybackDecisionResponse> {
    const tenant = await this.prisma.tenant.findUnique({ where: { key: tenantKey } })
    if (!tenant) throw new NotFoundException('Tenant not found')

    const content = await this.prisma.content.findFirst({
      where: { tenantId: tenant.id, id: contentId },
      include: {
        classification: true,
        cdnOverrideProvider: true,
      },
    })
    if (!content) throw new NotFoundException('Content not found')

    const appliedRules: PlaybackAppliedRule[] = []
    const remediationHints: string[] = []
    let allow = true
    let reason = 'allowed'
    let entitlement: PlaybackDecisionResponse['entitlement'] = null

    const geoRules = await this.prisma.geoPolicyRule.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'asc' },
    })

    const matchingGeo = geoRules.filter((r) => this.geoRuleMatches(r.match, ctx.country))
    if (matchingGeo.length > 0) {
      for (const r of matchingGeo) {
        appliedRules.push({
          layer: 'geo',
          ruleId: r.id,
          label: r.rule,
          detail: `${r.match} → ${r.action}`,
        })
        if (this.vpnPolicyBlocks(r.vpn, ctx.vpn)) {
          allow = false
          reason = 'vpn_blocked'
          remediationHints.push('Disable VPN or use a residential network to continue playback in this region.')
        } else if (this.vpnPolicyWarns(r.vpn, ctx.vpn)) {
          remediationHints.push('VPN detected — playback allowed but may be rate-limited per policy.')
        }
      }
      const denyRule = matchingGeo.find((r) => this.geoActionDenies(r.action))
      if (denyRule && allow) {
        allow = false
        reason = 'geo_denied'
        remediationHints.push('This title is not licensed in your current region.')
      }
    }

    const now = new Date()
    const rights = await this.prisma.rightsWindow.findMany({
      where: { tenantId: tenant.id, contentId: content.id, status: 'active' },
    })
    if (rights.length > 0) {
      const regionOk = (rw: (typeof rights)[0]) => {
        const reg = rw.region.trim().toLowerCase()
        if (reg === 'global' || reg === 'all' || reg === '*') return true
        return rw.region.toUpperCase() === ctx.country.toUpperCase()
      }
      const timeOk = (rw: (typeof rights)[0]) => rw.startDate <= now && (rw.endDate == null || rw.endDate >= now)
      const ok = rights.some((rw) => regionOk(rw) && timeOk(rw))
      if (!ok) {
        allow = false
        reason = 'rights_window'
        appliedRules.push({
          layer: 'rights',
          label: 'Active rights window',
          detail: 'No matching active window for this country and time',
        })
        remediationHints.push('Check rights & windows for this title and region, or wait until the license window opens.')
      } else {
        appliedRules.push({
          layer: 'rights',
          label: 'Rights window',
          detail: 'Active license matches request context',
        })
      }
    }

    if (allow) {
      const ent = await this.evaluateEntitlement(tenant.id, content, ctx, appliedRules, remediationHints)
      entitlement = ent.entitlement
      if (!ent.allow) {
        allow = false
        reason = ent.reason ?? 'entitlement_denied'
      }
    }

    const cls: ContentClassification | null = content.classification
    const parentalLockRequired =
      cls != null && this.tierRequiresParentalLock(cls.tier as unknown as string)
    if (parentalLockRequired && ctx.parentalUnlocked === false) {
      allow = false
      reason = 'parental_lock'
      appliedRules.push({
        layer: 'parental',
        label: 'Parental lock',
        detail: `Classification tier ${cls!.tier} requires unlocked adult profile`,
      })
      remediationHints.push('Switch to an adult profile or complete parental PIN verification to play this title.')
    } else if (parentalLockRequired) {
      appliedRules.push({
        layer: 'parental',
        label: 'Parental lock',
        detail: 'Tier requires lock — satisfied for this session',
      })
    }

    const drmRows = await this.prisma.drmPolicy.findMany({
      where: { tenantId: tenant.id },
      orderBy: { createdAt: 'asc' },
    })
    const drmPolicies = drmRows
      .filter((d) => (d.status || '').toLowerCase() === 'on' || (d.status || '').toLowerCase() === 'active')
      .map((d) => ({
        id: d.id,
        label: d.label,
        devices: d.devices,
        policy: d.policy,
        status: d.status,
      }))
    if (drmPolicies.length) {
      appliedRules.push({
        layer: 'drm',
        label: 'DRM policies',
        detail: `${drmPolicies.length} active policy row(s) apply at playback`,
      })
    }

    const bucket = this.contentTypeBucket(content)
    let selected: CDNProvider | null = content.cdnOverrideProvider
    let deliverySource: PlaybackDecisionResponse['delivery']['source'] = 'default_active_provider'

    if (selected) {
      deliverySource = 'title_override'
      appliedRules.push({
        layer: 'cdn',
        ruleId: selected.id,
        label: 'Per-title CDN override',
        detail: selected.name,
      })
    } else {
      const rules: (CDNRoutingRule & { provider: CDNProvider })[] = await this.prisma.cDNRoutingRule.findMany({
        where: { tenantId: tenant.id, enabled: true },
        orderBy: [{ priority: 'asc' }, { createdAt: 'asc' }],
        include: { provider: true },
      })
      for (const rr of rules) {
        if ((rr.provider.status || '').toLowerCase() === 'inactive') continue
        if (!this.routingConditionsMatch(rr.conditions, ctx, bucket)) continue
        selected = rr.provider
        deliverySource = 'routing_rule'
        appliedRules.push({
          layer: 'cdn',
          ruleId: rr.id,
          label: 'CDN routing rule',
          detail: rr.provider.name,
        })
        break
      }
    }

    if (!selected) {
      const fallback = await this.prisma.cDNProvider.findFirst({
        where: { tenantId: tenant.id, status: { not: 'inactive' } },
        orderBy: { name: 'asc' },
      })
      selected = fallback
      if (selected) {
        appliedRules.push({
          layer: 'cdn',
          label: 'Default CDN',
          detail: selected.name,
        })
      }
    }

    return {
      version: '1',
      allow,
      reason,
      appliedRules,
      remediationHints,
      entitlement,
      drmPolicies,
      delivery: {
        cdnProviderId: selected?.id ?? null,
        cdnProviderName: selected?.name ?? null,
        source: deliverySource,
      },
      classification: cls
        ? {
            tier: cls.tier as unknown as string,
            parentalLockRequired,
          }
        : null,
      content: {
        id: content.id,
        title: content.title,
        type: content.type,
        region: content.region,
      },
    }
  }
}
