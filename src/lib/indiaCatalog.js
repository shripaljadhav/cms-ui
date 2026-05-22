/** Official content-rating tiers for India-catalog titles. */
export const CLASSIFICATION_TIERS = ['U', 'UA7', 'UA13', 'UA16', 'A']

export function isIndiaCatalogRegion(region) {
  if (!region || typeof region !== 'string') return false
  const r = region.trim().toLowerCase()
  return r === 'in' || r === 'india' || r.includes('india')
}
