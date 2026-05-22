/** Shared dropdown / datalist options for Ad configuration. */

export const AD_SCENARIO_STATUS_OPTIONS = [
  { value: 'Active', label: 'Active — selectable on new titles' },
  { value: 'Live', label: 'Live — in production' },
  { value: 'Draft', label: 'Draft — hidden from title picker' },
  { value: 'Protected', label: 'Protected — policy locked' },
]

export const TARGETING_SCOPE_OPTIONS = [
  'Global',
  'Per title',
  'Per break',
  'Content metadata',
  'Dynamic per title',
  'Entitlement aware',
  'VOD · India',
  'White-label tenant',
]

export const VAST_VERSION_OPTIONS = ['VAST 3.x', 'VAST 4.x', 'VAST 4.1', 'IMA SDK']

export const SCENARIO_COVERAGE_PRESETS = [
  '80% of AVOD catalog',
  'SVOD + hybrid titles',
  'Creator uploads and free content',
  'Brand-sensitive long-form',
  'FAST channels only',
]

export const SCENARIO_BEHAVIOR_PRESETS = [
  'Pre-roll on, mid-roll at 120s and 300s, post-roll on',
  'Pre-roll off, post-roll off, mid-roll on after 18 minutes',
  '3 mid-rolls · skip after 5s where allowed',
  'Ads blocked by genre blacklist',
]

export const GENRE_BLACKLIST_PRESETS = [
  'Documentary',
  'Kids',
  'News',
  'Faith',
  'Sports',
  'Education',
]
