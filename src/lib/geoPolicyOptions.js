/** VPN handling labels — backend treats "block" / "warn" / "soft" as keywords in playback evaluation. */
export const VPN_HANDLING_OPTIONS = [
  { value: 'Allow (residential only)', label: 'Allow (residential only)' },
  { value: 'Soft warn', label: 'Soft warn' },
  { value: 'Block known DC IPs', label: 'Block known DC IPs' },
  { value: 'Block all VPN', label: 'Block all VPN' },
]

export const GEO_ACTION_OPTIONS = [
  { value: 'Allow full SVOD', label: 'Allow full SVOD' },
  { value: 'Temporary travel access 30d', label: 'Temporary travel access 30d' },
  { value: 'Deny playback', label: 'Deny playback (block this region)' },
]

/** Common ISO codes for multi-select (extend as needed). */
export const GEO_COUNTRY_OPTIONS = [
  { code: 'IN', label: 'India (IN)' },
  { code: 'US', label: 'United States (US)' },
  { code: 'GB', label: 'United Kingdom (GB)' },
  { code: 'DE', label: 'Germany (DE)' },
  { code: 'FR', label: 'France (FR)' },
  { code: 'AU', label: 'Australia (AU)' },
  { code: 'CA', label: 'Canada (CA)' },
  { code: 'AE', label: 'UAE (AE)' },
  { code: 'SG', label: 'Singapore (SG)' },
  { code: 'JP', label: 'Japan (JP)' },
  { code: 'CN', label: 'China (CN)' },
  { code: 'PK', label: 'Pakistan (PK)' },
]

export const MATCH_PRESET_OPTIONS = [
  { value: 'countries', label: 'Specific countries (multi-select)' },
  { value: 'eu', label: 'EU residency (all EU countries)' },
  { value: 'global', label: 'Global (all countries)' },
  { value: 'custom', label: 'Custom expression' },
]

export function buildCountriesMatch(codes) {
  const list = [...new Set((codes || []).map((c) => String(c).trim().toUpperCase()).filter(Boolean))]
  if (!list.length) return ''
  return `Geo = ${list.join(', ')}`
}

export function parseMatchPreset(match) {
  const m = String(match ?? '').trim()
  if (!m) return { preset: 'countries', countries: [], custom: '' }
  if (/^(\*|GLOBAL)$/i.test(m) || /^GLOBAL$/i.test(m)) {
    return { preset: 'global', countries: [], custom: m }
  }
  if (/EU|EUROPE|EU RESIDENCY/i.test(m)) {
    return { preset: 'eu', countries: [], custom: m }
  }
  const eq = m.match(/^Geo\s*=\s*(.+)$/i)
  if (eq) {
    const countries = eq[1]
      .split(/[,;\s]+/)
      .map((s) => s.trim().toUpperCase())
      .filter((s) => /^[A-Z]{2}$/.test(s))
    if (countries.length) return { preset: 'countries', countries, custom: m }
  }
  return { preset: 'custom', countries: [], custom: m }
}

export function normalizeVpnHandling(stored) {
  const s = String(stored ?? '').trim()
  const exact = VPN_HANDLING_OPTIONS.find((o) => o.value === s)
  if (exact) return exact.value
  if (/block/i.test(s) && /dc|datacenter|known/i.test(s)) return 'Block known DC IPs'
  if (/block/i.test(s)) return 'Block all VPN'
  if (/warn|soft/i.test(s)) return 'Soft warn'
  if (s) return s
  return VPN_HANDLING_OPTIONS[0].value
}

export function normalizeGeoAction(stored) {
  const s = String(stored ?? '').trim()
  const exact = GEO_ACTION_OPTIONS.find((o) => o.value === s)
  if (exact) return exact.value
  if (/deny|block/i.test(s)) return 'Deny playback'
  if (/travel/i.test(s)) return 'Temporary travel access 30d'
  if (s) return s
  return GEO_ACTION_OPTIONS[0].value
}

export function resolveMatchExpression(preset, countries, custom) {
  if (preset === 'global') return 'Global'
  if (preset === 'eu') return 'EU residency'
  if (preset === 'custom') return String(custom ?? '').trim()
  return buildCountriesMatch(countries)
}
