import { BadRequestException, NotFoundException } from '@nestjs/common'
import { Prisma } from '@prisma/client'
import { z } from 'zod'

export const SENSITIVE_ACTIONS = [
  'feature_flag.patch',
  'distribution.geo.patch',
  'distribution.drm.patch',
] as const

export type SensitiveAction = (typeof SENSITIVE_ACTIONS)[number]

const FeatureFlagPatchPayload = z.object({
  enabled: z.boolean().optional(),
  rollout: z.number().int().min(0).max(100).optional(),
  cohort: z.string().max(120).optional().nullable(),
  owner: z.string().max(120).optional().nullable(),
})

const GeoPatchPayload = z.object({
  rule: z.string().min(1).optional(),
  match: z.string().min(1).optional(),
  action: z.string().min(1).optional(),
  vpn: z.string().min(1).optional(),
})

const DrmPatchPayload = z.object({
  label: z.string().min(1).optional(),
  devices: z.string().min(1).optional(),
  policy: z.string().min(1).optional(),
  status: z.string().min(1).optional(),
})

export function parsePayloadForAction(action: string, payload: unknown): unknown {
  switch (action) {
    case 'feature_flag.patch':
      return FeatureFlagPatchPayload.parse(payload)
    case 'distribution.geo.patch':
      return GeoPatchPayload.parse(payload)
    case 'distribution.drm.patch':
      return DrmPatchPayload.parse(payload)
    default:
      throw new BadRequestException(
        `Unsupported action "${action}". Use one of: ${SENSITIVE_ACTIONS.join(', ')}`,
      )
  }
}

export function assertCreatePayloadValid(action: string, payload: unknown): void {
  const dto = parsePayloadForAction(action, payload)
  if (typeof dto === 'object' && dto !== null && Object.keys(dto as object).length === 0) {
    throw new BadRequestException('Payload must include at least one field to change')
  }
}

/**
 * Applies an approved change inside a transaction (FR-AUD-03).
 */
export async function applySensitiveChange(
  tx: Prisma.TransactionClient,
  tenantId: string,
  action: string,
  targetId: string,
  payload: Prisma.JsonValue,
): Promise<unknown> {
  switch (action) {
    case 'feature_flag.patch': {
      const dto = FeatureFlagPatchPayload.parse(payload)
      if (Object.keys(dto).length === 0) throw new BadRequestException('Empty feature flag patch')
      const existing = await tx.featureFlag.findFirst({ where: { id: targetId, tenantId } })
      if (!existing) throw new NotFoundException('Feature flag not found')
      const meta = { ...((existing.metadata as Record<string, unknown> | null) ?? {}) }
      if (dto.cohort !== undefined) {
        if (dto.cohort === null || dto.cohort === '') delete meta.cohort
        else meta.cohort = dto.cohort
      }
      if (dto.owner !== undefined) {
        if (dto.owner === null || dto.owner === '') delete meta.owner
        else meta.owner = dto.owner
      }
      const updateData: Prisma.FeatureFlagUpdateInput = {}
      if (dto.enabled !== undefined) updateData.enabled = dto.enabled
      if (dto.rollout !== undefined) updateData.rollout = dto.rollout
      if (dto.cohort !== undefined || dto.owner !== undefined) {
        updateData.metadata = meta as Prisma.InputJsonValue
      }
      return tx.featureFlag.update({ where: { id: targetId }, data: updateData })
    }
    case 'distribution.geo.patch': {
      const dto = GeoPatchPayload.parse(payload)
      if (Object.keys(dto).length === 0) throw new BadRequestException('Empty geo patch')
      const existing = await tx.geoPolicyRule.findFirst({ where: { id: targetId, tenantId } })
      if (!existing) throw new NotFoundException('Geo rule not found')
      return tx.geoPolicyRule.update({ where: { id: targetId }, data: dto })
    }
    case 'distribution.drm.patch': {
      const dto = DrmPatchPayload.parse(payload)
      if (Object.keys(dto).length === 0) throw new BadRequestException('Empty DRM patch')
      const existing = await tx.drmPolicy.findFirst({ where: { id: targetId, tenantId } })
      if (!existing) throw new NotFoundException('DRM policy not found')
      return tx.drmPolicy.update({ where: { id: targetId }, data: dto })
    }
    default:
      throw new BadRequestException(`Cannot apply unknown action "${action}"`)
  }
}
