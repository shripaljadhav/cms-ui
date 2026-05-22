/** Preset values for subscription / entitlement forms (studio CMS). */

export const PLAN_STATUS_OPTIONS = ['Active', 'Scheduled', 'Draft', 'Retired']

export const PLAN_QUALITY_OPTIONS = ['SD', 'HD', 'Full HD', 'Full HD + HDR', '4K + HDR', '4K HDR']

export const PLAN_DEVICE_OPTIONS = [
  '1 device',
  '2 devices',
  '4 devices',
  '6 devices',
  'Per purchase policy',
]

export const PLAN_ACCESS_OPTIONS = [
  'SVOD starter catalog',
  'Full premium library',
  'Premium, drama, downloads',
  'Live event / TVOD ticket',
  'AVOD with ads',
  'Premium + short-form',
  'Kids profile catalog',
]

export const PLAN_PRICE_PRESETS = [
  '₹99/mo',
  '₹149/mo',
  '₹199/mo',
  '₹299/mo',
  '₹499/mo',
  '₹149/event',
  '₹299/year',
  'Free (AVOD)',
]

export const REGION_OPTIONS = [
  'India',
  'Global',
  'India, SEA',
  'EU',
  'US',
  'India, SG',
  'Per-title',
]

export const ENTITLEMENT_DEVICE_OPTIONS = [
  '1 concurrent stream',
  '2 concurrent streams',
  '4 concurrent streams',
  '6 concurrent streams',
  'Per purchase policy',
]

export const ENTITLEMENT_ACCESS_OPTIONS = [
  'HD SVOD titles, limited downloads',
  'Full HD SVOD, short-form, creator catalog',
  '4K premium, drama, offline, early access',
  'Rental or event-specific entitlement window',
  'AVOD catalog with ad breaks',
  'Kids-safe catalog only',
]

export const PAYMENT_RAIL_STATUS_OPTIONS = ['Connected', 'Active', 'Pending', 'Disabled']

export const PAYMENT_RAIL_TITLE_OPTIONS = [
  'Razorpay',
  'Stripe',
  'PayU',
  'PhonePe',
  'Apple IAP',
  'Google Play Billing',
  'Billing retry rules',
]

export const CUSTOM_OPTION = '__custom__'

export function isPresetValue(value, options) {
  if (!value) return true
  return options.includes(value)
}

/** Map plan card “devices” text to entitlement device rule preset when possible. */
export function suggestDeviceRuleFromPlan(planDevices) {
  const d = String(planDevices ?? '').toLowerCase()
  if (d.includes('4')) return '4 concurrent streams'
  if (d.includes('2')) return '2 concurrent streams'
  if (d.includes('1')) return '1 concurrent stream'
  if (d.includes('purchase')) return 'Per purchase policy'
  return '2 concurrent streams'
}
