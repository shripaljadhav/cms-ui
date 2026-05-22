/**
 * Server-side publish readiness (SRS §14.1 Phase 1) — metadata checks and
 * India-catalog classification requirement. Pure helpers; Nest exceptions thrown in the service.
 */

export function isPublishIntent(status: string | undefined | null): boolean {
  if (!status || typeof status !== 'string') return false
  return status.trim().toLowerCase() === 'published'
}

export function isIndiaCatalogRegion(region: string | undefined | null): boolean {
  if (!region || typeof region !== 'string') return false
  const r = region.trim().toLowerCase()
  return r === 'in' || r === 'india' || r.includes('india')
}

export type PublishGateFields = {
  title: string
  language?: string | null
  genre: string
  ageRating?: string | null
  region: string
}

export function collectPublishReadinessViolations(effective: PublishGateFields): string[] {
  const v: string[] = []
  const title = (effective.title ?? '').trim()
  if (!title) v.push('title is required')
  else if (title.toLowerCase() === 'untitled') v.push('title must not be placeholder "Untitled"')
  if (!(effective.language ?? '').trim()) v.push('language is required')
  if (!(effective.genre ?? '').trim()) v.push('genre is required')
  if (!(effective.ageRating ?? '').trim()) v.push('age rating is required')
  return v
}

export function collectIndiaClassificationViolation(
  effective: Pick<PublishGateFields, 'region'>,
  hasClassification: boolean,
): string | null {
  if (!isIndiaCatalogRegion(effective.region)) return null
  if (hasClassification) return null
  return 'India-catalog content requires a classification tier (use PUT /api/content/:id/classification)'
}
