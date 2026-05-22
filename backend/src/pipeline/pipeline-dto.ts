import { BadRequestException } from '@nestjs/common'
import { z } from 'zod'

/** Shared limits — keep aligned with DB / product constraints */
export const POLICY_NAME_MAX = 200
export const URI_MAX = 4096
export const QC_CHECKS_MAX = 32
export const STORAGE_TRIGGER_DAYS_MAX = 36500

const STORAGE_TIERS = ['hot', 'warm', 'cold', 'archive'] as const
const POLICY_STATUS = ['active', 'paused'] as const

/**
 * QC check token: lowercase slug, pipeline vocabulary (e.g. loudness, black_frames).
 * Accepts human input; normalizes whitespace/case before validation.
 */
export const qcCheckSlugSchema = z
  .string()
  .transform((s) =>
    s
      .trim()
      .toLowerCase()
      .replace(/\s+/g, '_'),
  )
  .pipe(
    z
      .string()
      .min(1)
      .max(64)
      .regex(
        /^[a-z][a-z0-9_]*$/,
        'must be a lowercase slug using letters, digits, and underscores (e.g. loudness, black_frames)',
      ),
  )

export const CreateQcPolicyDtoSchema = z.object({
  name: z.string().trim().min(1).max(POLICY_NAME_MAX),
  checks: z.array(qcCheckSlugSchema).min(1).max(QC_CHECKS_MAX),
  blockPublish: z.boolean().optional(),
  status: z.enum(POLICY_STATUS).optional(),
})

export const UpdateQcPolicyDtoSchema = z
  .object({
    name: z.string().trim().min(1).max(POLICY_NAME_MAX).optional(),
    checks: z.array(qcCheckSlugSchema).min(1).max(QC_CHECKS_MAX).optional(),
    blockPublish: z.boolean().optional(),
    status: z.enum(POLICY_STATUS).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field is required',
  })

const optionalTrimmed = z.preprocess(
  (v) => (v === '' || v === undefined || v === null ? undefined : v),
  z.string().trim().max(120).optional(),
)

export const CreateStoragePolicyDtoSchema = z.object({
  name: z.string().trim().min(1).max(POLICY_NAME_MAX),
  tier: z.enum(STORAGE_TIERS),
  triggerDays: z.number().int().min(0).max(STORAGE_TRIGGER_DAYS_MAX),
  contentType: optionalTrimmed,
  status: z.enum(POLICY_STATUS).optional(),
})

export const UpdateStoragePolicyDtoSchema = z
  .object({
    name: z.string().trim().min(1).max(POLICY_NAME_MAX).optional(),
    tier: z.enum(STORAGE_TIERS).optional(),
    triggerDays: z.number().int().min(0).max(STORAGE_TRIGGER_DAYS_MAX).optional(),
    contentType: optionalTrimmed,
    status: z.enum(POLICY_STATUS).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field is required',
  })

function formatZodIssues(error: z.ZodError): string {
  return error.issues.map((issue) => `${issue.path.length ? issue.path.join('.') + ': ' : ''}${issue.message}`).join('; ')
}

export function parseZodBody<T>(schema: z.ZodType<T>, body: unknown): T {
  const result = schema.safeParse(body)
  if (!result.success) {
    throw new BadRequestException(formatZodIssues(result.error))
  }
  return result.data
}

function liveArchiveIdFromInputUri(uri: string | undefined): string | undefined {
  if (uri == null || uri === '') return undefined
  const m = /^live-archive:([^/?#\s]+)/.exec(String(uri).trim())
  return m ? m[1] : undefined
}

export const CreateJobDtoSchema = z
  .object({
    type: z.enum(['ingest', 'transcode', 'package', 'qc', 'live_vod']),
    inputUri: z.string().trim().max(URI_MAX).optional(),
    /** When type is live_vod, links the job to the live event row (optional if inputUri uses live-archive:&lt;id&gt;). */
    liveEventId: z.string().trim().min(1).max(URI_MAX).optional(),
  })
  .superRefine((data, ctx) => {
    if (data.type !== 'live_vod') return
    const fromUri = liveArchiveIdFromInputUri(data.inputUri)
    const fromField = data.liveEventId?.trim()
    if (!fromField && !fromUri) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'live_vod requires liveEventId or inputUri with prefix live-archive:',
        path: ['liveEventId'],
      })
    }
  })

export const CreateProfileDtoSchema = z.object({
  name: z.string().trim().min(1).max(POLICY_NAME_MAX),
  codec: z.string().trim().min(1).max(120),
  bitrate: z.string().trim().min(1).max(64),
  resolution: z.string().trim().min(1).max(32),
  fps: z.string().trim().max(16).optional(),
})

export const UpdateProfileDtoSchema = z
  .object({
    name: z.string().trim().min(1).max(POLICY_NAME_MAX).optional(),
    codec: z.string().trim().min(1).max(120).optional(),
    bitrate: z.string().trim().min(1).max(64).optional(),
    resolution: z.string().trim().min(1).max(32).optional(),
    fps: z.string().trim().max(16).optional(),
  })
  .refine((obj) => Object.keys(obj).length > 0, {
    message: 'At least one field is required',
  })
