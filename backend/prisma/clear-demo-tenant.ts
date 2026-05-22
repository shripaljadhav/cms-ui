/**
 * Wipe all operational data for the `demo` tenant.
 * Keeps: Tenant, TenantQuota, Admin role, admin@demo.local user, membership.
 *
 * Usage: npm run db:clear-demo
 * Optional: DEMO_TENANT_KEY=acme npm run db:clear-demo
 */
import 'dotenv/config'
import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const tenantKey = process.env.DEMO_TENANT_KEY ?? 'demo'

async function main() {
  const tenant = await prisma.tenant.findUnique({ where: { key: tenantKey } })
  if (!tenant) {
    console.error(`Tenant "${tenantKey}" not found. Run: npm run db:seed`)
    process.exit(1)
  }
  const tid = tenant.id
  console.log(`Clearing operational data for tenant "${tenantKey}" (${tid})…`)

  await prisma.$transaction(async (tx) => {
    const w = { where: { tenantId: tid } }

    await tx.webhookDelivery.deleteMany(w)
    await tx.pipelineJob.deleteMany(w)
    await tx.liveEvent.deleteMany(w)

    await tx.contentCollection.deleteMany({
      where: { collection: { tenantId: tid } },
    })
    await tx.collectionLiveChannelItem.deleteMany({
      where: { collection: { tenantId: tid } },
    })
    await tx.collection.deleteMany(w)

    await tx.episode.deleteMany(w)
    await tx.season.deleteMany(w)
    await tx.captionTrack.deleteMany(w)
    await tx.contentClassification.deleteMany(w)
    await tx.localeVariant.deleteMany(w)
    await tx.rightsWindow.deleteMany(w)
    await tx.content.deleteMany(w)

    await tx.epgProgram.deleteMany(w)
    await tx.liveChannel.deleteMany(w)
    await tx.catchupPolicy.deleteMany(w)
    await tx.geoPolicyRule.deleteMany(w)
    await tx.drmPolicy.deleteMany(w)
    await tx.cDNFailoverEvent.deleteMany(w)
    await tx.cDNRoutingRule.deleteMany(w)
    await tx.cDNProvider.deleteMany(w)

    await tx.moderationCase.deleteMany(w)
    await tx.genreBlacklistItem.deleteMany(w)
    await tx.targetingKey.deleteMany(w)
    await tx.adCreative.deleteMany(w)
    await tx.adScenario.deleteMany(w)
    await tx.packContentEntitlement.deleteMany({
      where: { pack: { tenantId: tid } },
    })
    await tx.productPack.deleteMany(w)
    await tx.entitlementRule.deleteMany(w)
    await tx.subscriptionPlan.deleteMany(w)
    await tx.paymentRail.deleteMany(w)
    await tx.coupon.deleteMany(w)
    await tx.taxRail.deleteMany(w)
    await tx.fastChannel.deleteMany(w)
    await tx.ssaiConfig.deleteMany(w)

    await tx.transcodeProfile.deleteMany(w)
    await tx.qcPolicy.deleteMany(w)
    await tx.storagePolicy.deleteMany(w)

    await tx.tag.deleteMany(w)
    await tx.calendarEvent.deleteMany(w)
    await tx.windowingChain.deleteMany(w)
    await tx.partnerFeed.deleteMany({ where: { partner: { tenantId: tid } } })
    await tx.syndicationAgreement.deleteMany({ where: { partner: { tenantId: tid } } })
    await tx.partner.deleteMany(w)

    await tx.notificationCampaign.deleteMany(w)
    await tx.notificationTemplate.deleteMany(w)
    await tx.scheduledReport.deleteMany(w)

    await tx.recommendationStrategy.deleteMany(w)
    await tx.experiment.deleteMany(w)
    await tx.viewerProfileTemplate.deleteMany(w)
    await tx.pointsRule.deleteMany(w)
    await tx.badge.deleteMany(w)
    await tx.challenge.deleteMany(w)
    await tx.reward.deleteMany(w)

    await tx.gROCase.deleteMany(w)
    await tx.complianceOfficer.deleteMany(w)
    await tx.privacyProgram.deleteMany(w)
    await tx.regionalComplianceRule.deleteMany(w)
    await tx.accessibilityPolicy.deleteMany(w)
    await tx.aiContentJob.deleteMany(w)

    await tx.webhookEndpoint.deleteMany(w)
    await tx.integrationConnection.deleteMany(w)
    await tx.featureFlag.deleteMany(w)
    await tx.approvalRequest.deleteMany(w)
    await tx.auditEvent.deleteMany(w)
    await tx.userInvite.deleteMany(w)

    await tx.tenantDomain.deleteMany(w)
    await tx.tenantSecret.deleteMany(w)
  })

  const counts = await Promise.all([
    prisma.content.count({ where: { tenantId: tid } }),
    prisma.collection.count({ where: { tenantId: tid } }),
    prisma.moderationCase.count({ where: { tenantId: tid } }),
    prisma.subscriptionPlan.count({ where: { tenantId: tid } }),
  ])
  console.log('Done. Remaining counts:', {
    content: counts[0],
    collections: counts[1],
    moderationCases: counts[2],
    plans: counts[3],
  })
  console.log('Login unchanged: admin@demo.local / admin123 (tenant: demo)')
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(() => prisma.$disconnect())
