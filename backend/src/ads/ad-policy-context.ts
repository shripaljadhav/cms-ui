import type { PrismaClient } from '@prisma/client'

export type TenantAdPolicySnapshot = {
  adsEnabled: boolean
  genreBlacklistEnforced: boolean
  defaultAdControls: {
    preRoll: boolean
    midRoll: boolean
    postRoll: boolean
    timestamps: string
  }
  defaultScenarioId: string | null
  vastVersion: string
  genreBlacklist: string[]
  primarySsai: {
    property: string
    adServer: string
    breakStyle: string
    status: string
  } | null
  targetingKeys: { key: string; value: string; scope: string }[]
}

const DEFAULT_TIMESTAMPS = '120, 300, 540'

export async function loadAdPolicyContext(
  prisma: PrismaClient,
  tenantId: string,
): Promise<TenantAdPolicySnapshot> {
  const [policy, blacklist, targetingKeys, ssai] = await Promise.all([
    prisma.tenantAdPolicy.findUnique({ where: { tenantId } }),
    prisma.genreBlacklistItem.findMany({
      where: { tenantId },
      select: { genre: true },
      orderBy: { genre: 'asc' },
    }),
    prisma.targetingKey.findMany({
      where: { tenantId },
      orderBy: { createdAt: 'asc' },
      select: { key: true, value: true, scope: true },
    }),
    prisma.ssaiConfig.findFirst({
      where: { tenantId, status: { in: ['Active', 'Live'] } },
      orderBy: { createdAt: 'asc' },
    }),
  ])

  return {
    adsEnabled: policy?.adsEnabled ?? true,
    genreBlacklistEnforced: policy?.genreBlacklistEnforced ?? true,
    defaultAdControls: {
      preRoll: policy?.defaultPreRoll ?? true,
      midRoll: policy?.defaultMidRoll ?? true,
      postRoll: policy?.defaultPostRoll ?? true,
      timestamps: policy?.defaultMidRollTimestamps?.trim() || DEFAULT_TIMESTAMPS,
    },
    defaultScenarioId: policy?.defaultScenarioId ?? null,
    vastVersion: policy?.vastVersion?.trim() || 'VAST 4.x',
    genreBlacklist: blacklist.map((b) => b.genre.trim().toLowerCase()).filter(Boolean),
    primarySsai: ssai
      ? {
          property: ssai.property,
          adServer: ssai.adServer,
          breakStyle: ssai.breakStyle,
          status: ssai.status,
        }
      : null,
    targetingKeys,
  }
}

export async function getOrCreateTenantAdPolicy(prisma: PrismaClient, tenantId: string) {
  const existing = await prisma.tenantAdPolicy.findUnique({ where: { tenantId } })
  if (existing) return existing
  return prisma.tenantAdPolicy.create({
    data: { tenantId },
  })
}
