import 'dotenv/config'
import { PrismaClient } from '@prisma/client'
import * as bcrypt from 'bcrypt'

const prisma = new PrismaClient()

async function main() {
  const tenant = await prisma.tenant.upsert({
    where: { key: 'demo' },
    update: { name: 'Demo Tenant' },
    create: { key: 'demo', name: 'Demo Tenant' },
  })

  await prisma.tenantQuota.upsert({
    where: { tenantId: tenant.id },
    update: {},
    create: { tenantId: tenant.id },
  })

  const adminRole = await prisma.role.upsert({
    where: { tenantId_name: { tenantId: tenant.id, name: 'Admin' } },
    update: {
      permissions: [
        'platform_admin',
        'content_read',
        'content_write',
        'pipeline_read',
        'pipeline_write',
        'distribution_read',
        'distribution_write',
        'monetization_read',
        'monetization_write',
        'ops_read',
        'ops_write',
      ],
    },
    create: {
      tenantId: tenant.id,
      name: 'Admin',
      permissions: [
        'platform_admin',
        'content_read',
        'content_write',
        'pipeline_read',
        'pipeline_write',
        'distribution_read',
        'distribution_write',
        'monetization_read',
        'monetization_write',
        'ops_read',
        'ops_write',
      ],
    },
  })

  const adminEmail = 'admin@demo.local'
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? 'admin123'
  const adminUser = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: { email: adminEmail, passwordHash: await bcrypt.hash(adminPassword, 12) },
  })

  await prisma.membership.upsert({
    where: { tenantId_userId: { tenantId: tenant.id, userId: adminUser.id } },
    update: { roleId: adminRole.id },
    create: { tenantId: tenant.id, userId: adminUser.id, roleId: adminRole.id },
  })

  const acmeTenant = await prisma.tenant.upsert({
    where: { key: 'acme' },
    update: { name: 'Acme Entertainment' },
    create: { key: 'acme', name: 'Acme Entertainment' },
  })

  await prisma.tenantQuota.upsert({
    where: { tenantId: acmeTenant.id },
    update: {},
    create: { tenantId: acmeTenant.id },
  })

  await prisma.featureFlag.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.featureFlag.createMany({
    data: [
      {
        tenantId: tenant.id,
        key: 'downloads.4k.premium',
        enabled: true,
        rollout: 100,
        metadata: { cohort: 'Premium IN', owner: 'Product' },
      },
      {
        tenantId: tenant.id,
        key: 'fast.channels.beta',
        enabled: true,
        rollout: 12,
        metadata: { cohort: 'US web', owner: 'Growth' },
      },
    ],
  })

  await prisma.recommendationStrategy.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.recommendationStrategy.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'Home hero — trending',
        strategy: 'editorial',
        cohort: 'All subscribers',
        surfaces: ['home'],
        status: 'live',
      },
      {
        tenantId: tenant.id,
        name: 'Because you watched',
        strategy: 'behavioral',
        cohort: 'Premium',
        surfaces: ['detail'],
        status: 'live',
      },
      {
        tenantId: tenant.id,
        name: 'Cold start kids',
        strategy: 'cold_start',
        cohort: 'Kids profile',
        surfaces: ['home'],
        status: 'draft',
      },
    ],
  })

  await prisma.viewerProfileTemplate.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.viewerProfileTemplate.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'Adults default',
        ratingsLock: 'UA16',
        downloads: true,
        concurrency: 2,
        status: 'active',
      },
      {
        tenantId: tenant.id,
        name: 'Kids',
        ratingsLock: 'U',
        downloads: false,
        concurrency: 1,
        status: 'active',
      },
    ],
  })

  const rows = [
    {
      id: 'CNT-1001',
      title: 'City of Echoes',
      type: 'Premium Series',
      genre: 'Drama',
      status: 'Active',
      region: 'Global',
      monetization: 'SVOD',
      updatedAtLabel: '10 min ago',
      language: 'English',
      description: 'A premium drama series exploring memory, loss, and hidden truths across a modern city.',
      releaseDate: '2026-03-20',
      ageRating: 'U/A 16+',
      tags: ['premium', 'drama', 'series', 'global'],
      publishingStatus: 'Published',
      visibility: 'Visible to all eligible users',
      sourceFile: 'city-of-echoes-master.mp4',
      outputManifest: 'city-of-echoes/master.m3u8',
      subtitles: ['English', 'Hindi'],
      hasEpisodes: true,
      adControls: { preRoll: false, midRoll: true, postRoll: false, timestamps: '120, 300, 540' },
      activity: [
        'Metadata updated by Shripal Jadhav • 12 min ago',
        'Thumbnail replaced • 28 min ago',
        'Video transcoding completed • 42 min ago',
        'Content moved to review state • 1 hr ago',
      ],
      processing: {
        jobId: 'TRX-2026-00428',
        jobStatus: 'Active',
        pipelineStatus: 'Healthy',
        streamingOutput: 'HLS • 360p / 720p / 1080p',
        retryAvailable: 'Yes',
        triggeredBy: 'Shripal Jadhav',
        startedAt: '12:02 PM',
        fileSize: '3.8 GB',
        codec: 'H.264',
        duration: '00:24:18',
        durationSec: 1458,
        steps: [
          { name: 'Source Upload', status: 'Completed', time: '12:02 PM' },
          { name: 'Validation', status: 'Completed', time: '12:03 PM' },
          { name: 'Transcoding', status: 'Completed', time: '12:11 PM' },
          { name: 'Packaging', status: 'Completed', time: '12:13 PM' },
          { name: 'Thumbnail Extraction', status: 'Completed', time: '12:14 PM' },
          { name: 'DRM / Protection', status: 'Completed', time: '12:16 PM' },
        ],
        outputs: [
          { label: '360p HLS', value: 'Ready' },
          { label: '720p HLS', value: 'Ready' },
          { label: '1080p HLS', value: 'Ready' },
          { label: 'Master Manifest', value: 'master.m3u8' },
          { label: 'Thumbnail Set', value: 'Generated' },
          { label: 'Subtitles', value: 'Ready' },
        ],
        logs: [
          'Upload received successfully from signed URL session.',
          'Source validation passed: codec H.264, duration 00:24:18.',
          'Transcode profile applied: HLS 360p / 720p / 1080p.',
          'Packaging completed successfully.',
          'DRM profile applied and playback manifest finalized.',
        ],
        readiness: { playbackReady: 'Yes', manifest: 'Ready', drm: 'Ready', publishEligible: 'Ready' },
      },
    },
    {
      id: 'CNT-1002',
      title: 'Street Food Secrets',
      type: 'UGC',
      genre: 'Lifestyle',
      status: 'Processing',
      region: 'India',
      monetization: 'AVOD',
      updatedAtLabel: '25 min ago',
      language: 'Hindi',
      description: 'A fast-moving creator-led series exploring local food stories, vendors, and city culture.',
      releaseDate: '2026-03-19',
      ageRating: 'U',
      tags: ['ugc', 'food', 'lifestyle', 'creator'],
      publishingStatus: 'Ready for Review',
      visibility: 'Visible to all eligible users',
      sourceFile: 'street-food-secrets-cut.mp4',
      outputManifest: 'street-food-secrets/master.m3u8',
      subtitles: ['Hindi', 'English'],
      hasEpisodes: false,
      adControls: { preRoll: true, midRoll: true, postRoll: true, timestamps: '120, 300' },
      activity: ['Upload started from creator dashboard • 25 min ago', 'Metadata completed and sent for review • 18 min ago'],
      processing: {
        jobId: 'TRX-2026-00464',
        jobStatus: 'Processing',
        pipelineStatus: 'Encoding in progress',
        streamingOutput: 'HLS target • 360p / 720p / 1080p',
        retryAvailable: 'No',
        triggeredBy: 'Aisha Khan',
        startedAt: '2:14 PM',
        fileSize: '1.6 GB',
        codec: 'H.264',
        duration: '00:38:11',
        durationSec: 2291,
        steps: [
          { name: 'Source Upload', status: 'Completed', time: '2:14 PM' },
          { name: 'Validation', status: 'Completed', time: '2:15 PM' },
          { name: 'Transcoding', status: 'Processing', time: '2:19 PM' },
          { name: 'Packaging', status: 'Pending', time: '—' },
          { name: 'Thumbnail Extraction', status: 'Pending', time: '—' },
          { name: 'DRM / Protection', status: 'Pending', time: '—' },
        ],
        outputs: [
          { label: '360p HLS', value: 'Queued' },
          { label: '720p HLS', value: 'Processing' },
          { label: '1080p HLS', value: 'Pending' },
          { label: 'Master Manifest', value: 'Pending' },
          { label: 'Thumbnail Set', value: 'Pending' },
          { label: 'Subtitles', value: 'Pending' },
        ],
        logs: ['Upload received successfully from signed URL session.', 'Transcode profile submitted to encoder queue.'],
        readiness: { playbackReady: 'No', manifest: 'Pending', drm: 'Pending', publishEligible: 'Conditional' },
      },
    },
    {
      id: 'CNT-1004',
      title: 'Final Whistle Replay',
      type: 'Sports Replay',
      genre: 'Sports',
      status: 'Active',
      region: 'SEA',
      monetization: 'TVOD',
      updatedAtLabel: '1 hr ago',
      language: 'English',
      description: 'A premium replay experience for sports fans with event-based entitlement and replay access.',
      releaseDate: '2026-03-18',
      ageRating: 'U',
      tags: ['sports', 'replay', 'tvod', 'event'],
      publishingStatus: 'Published',
      visibility: 'Visible to all eligible users',
      sourceFile: 'final-whistle-replay.mp4',
      outputManifest: 'final-whistle-replay/master.m3u8',
      subtitles: ['English'],
      hasEpisodes: false,
      adControls: { preRoll: false, midRoll: false, postRoll: false, timestamps: '' },
      activity: ['Replay window extended by 24 hours • 1 hr ago', 'TVOD event price updated • 2 hrs ago'],
      processing: {
        jobId: 'TRX-2026-00412',
        jobStatus: 'Active',
        pipelineStatus: 'Healthy',
        streamingOutput: 'HLS • 360p / 720p / 1080p',
        retryAvailable: 'Yes',
        triggeredBy: 'Rohan Mehta',
        startedAt: '10:12 AM',
        fileSize: '5.2 GB',
        codec: 'H.264',
        duration: '02:03:21',
        durationSec: 7401,
        steps: [
          { name: 'Source Upload', status: 'Completed', time: '10:12 AM' },
          { name: 'Validation', status: 'Completed', time: '10:14 AM' },
          { name: 'Transcoding', status: 'Completed', time: '10:48 AM' },
          { name: 'Packaging', status: 'Completed', time: '10:53 AM' },
          { name: 'Thumbnail Extraction', status: 'Completed', time: '10:54 AM' },
          { name: 'DRM / Protection', status: 'Completed', time: '10:58 AM' },
        ],
        outputs: [{ label: 'Master Manifest', value: 'master.m3u8' }],
        logs: ['Ingest completed for replay asset.', 'Replay entitlement bound to event pass product.'],
        readiness: { playbackReady: 'Yes', manifest: 'Ready', drm: 'Ready', publishEligible: 'Ready' },
      },
    },
  ]

  for (const row of rows) {
    await prisma.content.upsert({
      where: { id: row.id },
      update: { ...row, tenantId: tenant.id, performanceMetric: null, performanceRevenue: null },
      create: { ...row, tenantId: tenant.id, performanceMetric: null, performanceRevenue: null },
    })
  }

  await prisma.tag.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.tag.createMany({
    data: [
      { tenantId: tenant.id, name: 'drama', category: 'genre', curated: true },
      { tenantId: tenant.id, name: 'premium', category: 'tier', curated: true },
      { tenantId: tenant.id, name: 'sports', category: 'genre', curated: true },
      { tenantId: tenant.id, name: 'ugc', category: 'source', curated: false },
      { tenantId: tenant.id, name: 'lifestyle', category: 'genre', curated: false },
      { tenantId: tenant.id, name: 'series', category: 'format', curated: true },
    ],
  })

  await prisma.localeVariant.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.localeVariant.createMany({
    data: [
      {
        tenantId: tenant.id,
        contentId: 'CNT-1001',
        locale: 'en-IN',
        title: 'City of Echoes',
        subtitleStatus: 'ready',
        audioStatus: 'ready',
      },
      {
        tenantId: tenant.id,
        contentId: 'CNT-1001',
        locale: 'hi-IN',
        title: 'इकोज़ का शहर',
        subtitleStatus: 'ready',
        audioStatus: 'missing',
      },
      {
        tenantId: tenant.id,
        contentId: 'CNT-1002',
        locale: 'en-IN',
        title: 'Street Food Secrets',
        subtitleStatus: 'ready',
        audioStatus: 'ready',
      },
      {
        tenantId: tenant.id,
        contentId: 'CNT-1002',
        locale: 'hi-IN',
        title: null,
        subtitleStatus: 'missing',
        audioStatus: 'missing',
      },
      {
        tenantId: tenant.id,
        contentId: 'CNT-1004',
        locale: 'en-IN',
        title: 'Final Whistle Replay',
        subtitleStatus: 'ready',
        audioStatus: 'ready',
      },
    ],
  })

  await prisma.regionalComplianceRule.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.regionalComplianceRule.createMany({
    data: [
      {
        tenantId: tenant.id,
        region: 'India',
        rulesSummary: 'CBFC + IT Rules; kids protections on UGC',
        certification: 'Self-class + panel spot checks',
        status: 'Compliant',
      },
      {
        tenantId: tenant.id,
        region: 'European Union',
        rulesSummary: 'AVMSD age labels, portability, GDPR minors',
        certification: 'PEGI-aligned advisory',
        status: 'Review',
      },
      {
        tenantId: tenant.id,
        region: 'United States',
        rulesSummary: 'TV parental guidelines; state privacy minors',
        certification: 'MPA alignment',
        status: 'Compliant',
      },
    ],
  })

  await prisma.moderationCase.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.moderationCase.createMany({
    data: [
      {
        tenantId: tenant.id,
        caseCode: 'MOD-2048',
        title: 'Swipe Stories Ep. 09',
        reason: 'User reports and policy keyword match',
        severity: 'High',
        source: 'UGC / creator upload',
        status: 'Escalated',
        contentId: null,
      },
      {
        tenantId: tenant.id,
        caseCode: 'MOD-2049',
        title: 'Street Food Secrets',
        reason: 'Missing banner artwork metadata',
        severity: 'Medium',
        source: 'Catalog QA',
        status: 'Review',
        contentId: 'CNT-1002',
      },
      {
        tenantId: tenant.id,
        caseCode: 'MOD-2050',
        title: 'Final Whistle Replay',
        reason: 'Regional rights validation',
        severity: 'Low',
        source: 'Compliance',
        status: 'Pending',
        contentId: 'CNT-1004',
      },
      {
        tenantId: tenant.id,
        caseCode: 'MOD-2051',
        title: 'City of Echoes S1E04',
        reason: 'Age rating mismatch',
        severity: 'High',
        source: 'Editorial review',
        status: 'Pending',
        contentId: 'CNT-1001',
      },
    ],
  })

  await prisma.contentClassification.upsert({
    where: { contentId: 'CNT-1002' },
    update: { tier: 'U', assignedBy: adminEmail },
    create: {
      tenantId: tenant.id,
      contentId: 'CNT-1002',
      tier: 'U',
      rationale: 'Seed: India-catalog UGC title',
      assignedBy: adminEmail,
    },
  })

  await prisma.contentCollection.deleteMany({
    where: { collection: { tenantId: tenant.id } },
  })
  await prisma.collection.deleteMany({ where: { tenantId: tenant.id } })

  const colTrending = await prisma.collection.create({
    data: {
      tenantId: tenant.id,
      name: 'Trending Now',
      description: 'Home hero rail',
      surface: 'home',
      status: 'live',
      railKind: 'content',
      clientKey: 'home.hero',
      appMetadata: { layout: 'hero', displayTitle: 'Trending Now' },
    },
  })
  await prisma.collection.createMany({
    data: [
      { tenantId: tenant.id, name: 'Top Movies', description: 'Premium row 2', surface: 'home', status: 'live', railKind: 'content', clientKey: 'home.top_movies' },
      { tenantId: tenant.id, name: 'Drama Tonight', description: 'Short-form feed', surface: 'home', status: 'draft', railKind: 'content' },
      { tenantId: tenant.id, name: 'Editor Picks', description: 'Home row 5', surface: 'home', status: 'draft', railKind: 'content' },
    ],
  })
  const seedC1 = await prisma.content.findUnique({ where: { id: 'CNT-1001' } })
  const seedC2 = await prisma.content.findUnique({ where: { id: 'CNT-1002' } })
  if (seedC1 && seedC2) {
    await prisma.contentCollection.createMany({
      data: [
        { collectionId: colTrending.id, contentId: seedC1.id, position: 0 },
        { collectionId: colTrending.id, contentId: seedC2.id, position: 1 },
      ],
    })
  }

  await prisma.rightsWindow.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.rightsWindow.createMany({
    data: [
      {
        tenantId: tenant.id,
        contentId: 'CNT-1001',
        region: 'Global',
        startDate: new Date('2026-01-01T00:00:00Z'),
        endDate: null,
        tier: 'svod',
        status: 'active',
      },
      {
        tenantId: tenant.id,
        contentId: 'CNT-1002',
        region: 'India',
        startDate: new Date('2026-03-01T00:00:00Z'),
        endDate: new Date('2027-03-01T00:00:00Z'),
        tier: 'avod',
        status: 'active',
      },
      {
        tenantId: tenant.id,
        contentId: null,
        region: 'SEA',
        startDate: new Date('2026-01-15T00:00:00Z'),
        endDate: null,
        tier: 'svod',
        status: 'scheduled',
      },
    ],
  })

  // Seasons & episodes for CNT-1001
  const content1001 = await prisma.content.findUnique({ where: { id: 'CNT-1001' } })
  if (content1001) {
    await prisma.episode.deleteMany({ where: { tenantId: tenant.id, contentId: content1001.id } })
    await prisma.season.deleteMany({ where: { tenantId: tenant.id, contentId: content1001.id } })

    const s1 = await prisma.season.create({
      data: { tenantId: tenant.id, contentId: content1001.id, name: 'Season 1', seasonNo: 1, status: 'Published', episodesCount: 8 },
    })
    const s2 = await prisma.season.create({
      data: { tenantId: tenant.id, contentId: content1001.id, name: 'Season 2', seasonNo: 2, status: 'Draft', episodesCount: 6 },
    })

    await prisma.episode.createMany({
      data: [
        { id: 'EP-001', tenantId: tenant.id, contentId: content1001.id, seasonId: s1.id, episodeNo: 'E01', title: 'The Arrival', duration: '24m', status: 'Published', releaseDate: '2026-03-12', processing: 'Ready' },
        { id: 'EP-002', tenantId: tenant.id, contentId: content1001.id, seasonId: s1.id, episodeNo: 'E02', title: 'Hidden Signals', duration: '26m', status: 'Published', releaseDate: '2026-03-13', processing: 'Ready' },
        { id: 'EP-003', tenantId: tenant.id, contentId: content1001.id, seasonId: s1.id, episodeNo: 'E03', title: 'Falling Quiet', duration: '25m', status: 'Review', releaseDate: '2026-03-20', processing: 'Processing' },
        { id: 'EP-201', tenantId: tenant.id, contentId: content1001.id, seasonId: s2.id, episodeNo: 'E01', title: 'Cold Transit', duration: '24m', status: 'Draft', releaseDate: null, processing: 'Not Started' },
      ],
      skipDuplicates: true,
    })
  }

  await prisma.auditEvent.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.auditEvent.createMany({
    data: [
      { tenantId: tenant.id, actor: adminEmail, actorUserId: adminUser.id, action: 'seed.init', target: 'tenant:demo', ip: '127.0.0.1' },
    ],
  })

  // Distribution seed data
  await prisma.drmPolicy.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.geoPolicyRule.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.catchupPolicy.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.epgProgram.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.liveChannel.deleteMany({ where: { tenantId: tenant.id } })

  await prisma.drmPolicy.createMany({
    data: [
      { tenantId: tenant.id, label: 'Widevine L1', devices: 'Android TV, mobile', policy: '4K requires L1', status: 'On' },
      { tenantId: tenant.id, label: 'FairPlay', devices: 'iOS, tvOS, Safari', policy: 'HDCP required', status: 'On' },
      { tenantId: tenant.id, label: 'PlayReady', devices: 'Smart TV, Xbox', policy: 'Standard', status: 'On' },
    ],
  })

  await prisma.geoPolicyRule.createMany({
    data: [
      { tenantId: tenant.id, rule: 'India catalog', match: 'Geo = IN', action: 'Allow full SVOD', vpn: 'Block known DC IPs' },
      { tenantId: tenant.id, rule: 'EU portability', match: 'EU residency', action: 'Temporary travel access 30d', vpn: 'Soft warn' },
    ],
  })

  const ch1 = await prisma.liveChannel.create({
    data: { tenantId: tenant.id, name: 'Pulse Sports HD', type: 'Linear', epgId: 'EPG-PS-01', adBreak: 'SSAI 6×/hr', status: 'On air' },
  })
  const ch2 = await prisma.liveChannel.create({
    data: { tenantId: tenant.id, name: 'Drama Fast', type: 'FAST', epgId: 'EPG-DF-02', adBreak: 'Pod 120s', status: 'Scheduled' },
  })

  const now = new Date()
  await prisma.epgProgram.createMany({
    data: [
      { tenantId: tenant.id, channelId: ch1.id, title: 'Live Match Replay', startTime: new Date(now.getTime() - 30 * 60 * 1000), endTime: new Date(now.getTime() + 30 * 60 * 1000) },
      { tenantId: tenant.id, channelId: ch1.id, title: 'Sports News', startTime: new Date(now.getTime() + 30 * 60 * 1000), endTime: new Date(now.getTime() + 60 * 60 * 1000) },
      { tenantId: tenant.id, channelId: ch2.id, title: 'Drama Loop Block', startTime: new Date(now.getTime()), endTime: new Date(now.getTime() + 60 * 60 * 1000) },
    ],
  })

  await prisma.catchupPolicy.createMany({
    data: [
      { tenantId: tenant.id, region: 'India', window: '7 days', dvrHours: 'N/A', policy: 'Catch-up only' },
      { tenantId: tenant.id, region: 'US', window: '72h', dvrHours: '50h cloud DVR', policy: 'Record + replay' },
    ],
  })

  // Monetization seed data
  await prisma.subscriptionPlan.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.entitlementRule.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.paymentRail.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.coupon.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.taxRail.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.fastChannel.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.ssaiConfig.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.adScenario.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.targetingKey.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.genreBlacklistItem.deleteMany({ where: { tenantId: tenant.id } })

  await prisma.subscriptionPlan.createMany({
    data: [
      { tenantId: tenant.id, name: 'Basic', price: '₹99/mo', quality: 'HD', devices: '1 device', access: 'SVOD starter catalog', status: 'Active' },
      { tenantId: tenant.id, name: 'Standard', price: '₹199/mo', quality: 'Full HD', devices: '2 devices', access: 'Full premium library', status: 'Active' },
      { tenantId: tenant.id, name: 'Premium', price: '₹299/mo', quality: '4K + HDR', devices: '4 devices', access: 'Premium, drama, downloads', status: 'Active', featured: true },
      { tenantId: tenant.id, name: 'Event Pass', price: '₹149/event', quality: 'Full HD', devices: '1 device', access: 'Live event / TVOD ticket', status: 'Scheduled' },
    ],
  })

  await prisma.entitlementRule.createMany({
    data: [
      { tenantId: tenant.id, plan: 'Basic', regions: 'India', devices: '1 concurrent stream', access: 'HD SVOD titles, limited downloads' },
      { tenantId: tenant.id, plan: 'Standard', regions: 'India, SEA', devices: '2 concurrent streams', access: 'Full HD SVOD, short-form, creator catalog' },
      { tenantId: tenant.id, plan: 'Premium', regions: 'Global', devices: '4 concurrent streams', access: '4K premium, drama, offline, early access' },
      { tenantId: tenant.id, plan: 'TVOD / Event', regions: 'Per-title', devices: 'Per purchase policy', access: 'Rental or event-specific entitlement window' },
    ],
  })

  await prisma.paymentRail.createMany({
    data: [
      { tenantId: tenant.id, title: 'Razorpay', description: 'UPI, cards, and net banking for India-first checkout experiences.', status: 'Connected' },
      { tenantId: tenant.id, title: 'Stripe', description: 'International cards, subscriptions, and recurring renewal management.', status: 'Connected' },
      { tenantId: tenant.id, title: 'Billing retry rules', description: 'Three retry attempts before delinquent status and user notification.', status: 'Active' },
    ],
  })

  await prisma.coupon.createMany({
    data: [
      { tenantId: tenant.id, code: 'MONSOON25', type: 'Percent', value: '25%', cap: '₹500', redeemed: '1,842', expires: '2026-09-30', status: 'Active' },
      { tenantId: tenant.id, code: 'FIRST3', type: 'Trial extension', value: '+3 days', cap: '—', redeemed: '420', expires: '2026-12-31', status: 'Active' },
    ],
  })

  await prisma.taxRail.createMany({
    data: [
      { tenantId: tenant.id, region: 'India', provider: 'GSTIN validated', rate: '18% on SVOD', invoice: 'IRN e-invoice', status: 'Connected' },
      { tenantId: tenant.id, region: 'EU', provider: 'OSS scheme', rate: 'Per member state', invoice: 'VAT ID', status: 'Connected' },
    ],
  })

  await prisma.fastChannel.createMany({
    data: [
      { tenantId: tenant.id, name: 'Retro Cinema FAST', epgSlots: '24×7', fillRate: '94%', ssp: 'GAM', status: 'Live' },
      { tenantId: tenant.id, name: 'Comedy Shorts FAST', epgSlots: '12h loop', fillRate: '88%', ssp: 'GAM', status: 'Live' },
    ],
  })

  await prisma.ssaiConfig.createMany({
    data: [
      { tenantId: tenant.id, property: 'Web + CTV', adServer: 'GAM 360', breakStyle: 'Podded 90–120s', beacon: 'VAST + OM', status: 'Active' },
      { tenantId: tenant.id, property: 'Mobile apps', adServer: 'GAM + mediation', breakStyle: 'Pre/mid only', beacon: 'OM SDK', status: 'Active' },
    ],
  })

  const sampleVast =
    'https://pubads.g.doubleclick.net/gampad/ads?iu=/21775744923/external/single_ad_samples&sz=640x480&cust_params=sample_ct%3Dlinear&ciu_szs=300x250%2C728x90&gdfp_req=1&output=vast&unviewed_position_start=1&env=vp&impl=s&correlator=&content_id={{contentId}}&offset={{offsetSec}}&break={{breakType}}'

  await prisma.adScenario.createMany({
    data: [
      {
        tenantId: tenant.id,
        title: 'Premium catalog default',
        coverage: 'SVOD + hybrid titles',
        behavior: 'Pre-roll off, post-roll off, mid-roll on after 18 minutes',
        status: 'Live',
        vastEndpointTemplate: sampleVast,
      },
      {
        tenantId: tenant.id,
        title: 'UGC ad-supported default',
        coverage: 'Creator uploads and free content',
        behavior: 'Pre-roll on, mid-roll at 120s and 300s, post-roll on',
        status: 'Live',
        vastEndpointTemplate: sampleVast,
      },
      {
        tenantId: tenant.id,
        title: 'Documentary safeguard',
        coverage: 'Brand-sensitive long-form',
        behavior: 'Ads blocked by genre blacklist',
        status: 'Protected',
        vastEndpointTemplate: sampleVast,
      },
    ],
  })

  const premiumScenario = await prisma.adScenario.findFirst({
    where: { tenantId: tenant.id, title: 'Premium catalog default' },
  })
  const ugcScenario = await prisma.adScenario.findFirst({
    where: { tenantId: tenant.id, title: 'UGC ad-supported default' },
  })
  if (premiumScenario) {
    await prisma.content.updateMany({
      where: { tenantId: tenant.id, id: { in: ['CNT-1001', 'CNT-1004'] } },
      data: { adScenarioId: premiumScenario.id },
    })
  }
  if (ugcScenario) {
    await prisma.content.updateMany({
      where: { tenantId: tenant.id, id: 'CNT-1002' },
      data: { adScenarioId: ugcScenario.id },
    })
  }

  await prisma.targetingKey.createMany({
    data: [
      { tenantId: tenant.id, key: 'genre', value: 'drama', scope: 'Content metadata' },
      { tenantId: tenant.id, key: 'content_id', value: 'CNT-1001', scope: 'Dynamic per title' },
      { tenantId: tenant.id, key: 'tier', value: 'premium', scope: 'Entitlement aware' },
      { tenantId: tenant.id, key: 'tenant', value: 'aurora-play', scope: 'White-label tenant' },
    ],
  })

  await prisma.genreBlacklistItem.createMany({
    data: ['Documentary', 'Kids', 'News', 'Faith'].map((genre) => ({ tenantId: tenant.id, genre })),
    skipDuplicates: true,
  })

  await prisma.tenantAdPolicy.upsert({
    where: { tenantId: tenant.id },
    create: {
      tenantId: tenant.id,
      adsEnabled: true,
      defaultPreRoll: true,
      defaultMidRoll: true,
      defaultPostRoll: true,
      defaultMidRollTimestamps: '120, 300, 540',
      defaultScenarioId: ugcScenario?.id ?? premiumScenario?.id ?? null,
      genreBlacklistEnforced: true,
      vastVersion: 'VAST 4.x',
    },
    update: {
      defaultScenarioId: ugcScenario?.id ?? premiumScenario?.id ?? null,
      genreBlacklistEnforced: true,
    },
  })

  await prisma.webhookDelivery.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.webhookEndpoint.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.integrationConnection.deleteMany({ where: { tenantId: tenant.id } })

  await prisma.webhookEndpoint.createMany({
    data: [
      {
        tenantId: tenant.id,
        url: 'http://localhost:9999/webhook',
        events: 'asset.ready, title.published, subscription.changed',
        secret: 'demo-secret',
        active: true,
      },
    ],
  })

  await prisma.integrationConnection.createMany({
    data: [
      { tenantId: tenant.id, name: 'Gracenote TMS', type: 'Metadata enrichment', sync: 'Nightly', status: 'Connected' },
      { tenantId: tenant.id, name: 'Braze', type: 'Lifecycle marketing', sync: 'Real-time events', status: 'Connected' },
      { tenantId: tenant.id, name: 'Zendesk', type: 'Support', sync: 'Tickets', status: 'Paused' },
    ],
  })

  await prisma.syndicationAgreement.deleteMany({ where: { partner: { tenantId: tenant.id } } })
  await prisma.partnerFeed.deleteMany({ where: { partner: { tenantId: tenant.id } } })
  await prisma.partner.deleteMany({ where: { tenantId: tenant.id } })
  const partnerA = await prisma.partner.create({
    data: {
      tenantId: tenant.id,
      name: 'Regional MVPD Alpha',
      region: 'IN',
      accessScope: ['movie', 'series'],
      status: 'active',
    },
  })
  await prisma.partnerFeed.create({
    data: {
      partnerId: partnerA.id,
      format: 'json',
      endpointUrl: 'https://partner.example.com/feed/demo',
      fieldMappings: { title: 'name', artwork: 'poster' },
      status: 'active',
      lastPushedAt: new Date(),
    },
  })
  await prisma.syndicationAgreement.create({
    data: {
      partnerId: partnerA.id,
      contentScope: ['movie', 'series'],
      regions: ['IN', 'LK'],
      startDate: new Date('2025-01-01'),
      endDate: new Date('2027-12-31'),
      revenueShare: 12.5,
      status: 'active',
    },
  })

  await prisma.cDNRoutingRule.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.cDNProvider.deleteMany({ where: { tenantId: tenant.id } })
  const cdnA = await prisma.cDNProvider.create({
    data: {
      tenantId: tenant.id,
      name: 'CloudFront primary',
      regions: ['ap-south-1', 'us-east-1'],
      protocols: ['HLS', 'DASH', 'CMAF'],
      costPerGB: 0.085,
      status: 'active',
    },
  })
  await prisma.cDNProvider.create({
    data: {
      tenantId: tenant.id,
      name: 'Fastly standby',
      regions: ['global'],
      protocols: ['HLS', 'LL-HLS'],
      costPerGB: 0.092,
      status: 'standby',
    },
  })
  await prisma.cDNRoutingRule.create({
    data: {
      tenantId: tenant.id,
      providerId: cdnA.id,
      priority: 10,
      conditions: { geo: 'IN', device: 'ctv', contentType: 'vod' },
      enabled: true,
    },
  })

  await prisma.calendarEvent.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.calendarEvent.createMany({
    data: [
      {
        tenantId: tenant.id,
        contentId: 'CNT-1001',
        title: 'Publish — City of Echoes bonus ep',
        eventType: 'publish',
        region: 'IN',
        scheduledAt: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
        status: 'pending',
      },
      {
        tenantId: tenant.id,
        title: 'Rights window closes — legacy library batch',
        eventType: 'expire',
        region: 'EU',
        scheduledAt: new Date(Date.now() + 10 * 24 * 60 * 60 * 1000),
        status: 'pending',
      },
    ],
  })

  await prisma.windowingChain.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.windowingChain.create({
    data: {
      tenantId: tenant.id,
      name: 'Standard theatrical → SVOD',
      contentType: 'movie',
      status: 'active',
      steps: [
        { tier: 'theatrical', offsetDays: 0, regions: ['IN'] },
        { tier: 'tvod', offsetDays: 45, regions: ['IN', 'US'] },
        { tier: 'svod', offsetDays: 120, regions: ['global'] },
      ],
    },
  })

  await prisma.liveEventIncident.deleteMany({ where: { liveEvent: { tenantId: tenant.id } } })
  await prisma.liveEventChecklistItem.deleteMany({ where: { liveEvent: { tenantId: tenant.id } } })
  await prisma.liveEvent.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.liveEvent.create({
    data: {
      tenantId: tenant.id,
      title: 'Cup Final — simulcast',
      scheduledStart: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
      status: 'planned',
      outputs: [{ type: 'ott', url: 's3://events/cup-final', status: 'pending' }],
    },
  })

  await prisma.gROCase.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.gROCase.create({
    data: {
      tenantId: tenant.id,
      complainant: 'Demo user',
      email: 'user@example.com',
      contentId: 'CNT-1001',
      description: 'Sample grievance for dashboard (seed).',
      status: 'submitted',
    },
  })

  await prisma.complianceOfficer.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.notificationCampaign.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.notificationTemplate.deleteMany({ where: { tenantId: tenant.id } })
  const tplPush = await prisma.notificationTemplate.create({
    data: {
      tenantId: tenant.id,
      name: 'Episode drop — push',
      channel: 'push',
      body: 'New episode of {{series}} is live. Tap to continue watching.',
      note: 'Drama / series cadence',
    },
  })
  await prisma.notificationTemplate.create({
    data: {
      tenantId: tenant.id,
      name: 'Renewal reminder — email',
      channel: 'email',
      subject: 'Your plan renews soon',
      body: 'Hi {{name}}, renew to keep premium access.',
      note: 'Lifecycle',
    },
  })
  await prisma.notificationCampaign.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'New Episode Drop',
        templateId: tplPush.id,
        channel: 'push',
        audience: 'drama_followers',
        schedule: 'Daily at 7:00 PM',
        status: 'scheduled',
      },
      {
        tenantId: tenant.id,
        name: 'Weekend Sports Promo',
        channel: 'sms',
        audience: 'sports_cohort',
        schedule: 'Friday at 5:30 PM',
        status: 'draft',
      },
    ],
  })

  await prisma.scheduledReport.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.scheduledReport.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'Weekly watch-time export',
        metrics: ['mau', 'watch_time', 'completion'],
        frequency: 'weekly',
        channel: 'email',
        destination: 'analytics@demo.local',
        format: 'csv',
        status: 'active',
      },
    ],
  })

  await prisma.privacyProgram.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.privacyProgram.createMany({
    data: [
      {
        tenantId: tenant.id,
        topic: 'CMP & consent banners',
        regions: 'IN, EU, US-CA',
        status: 'active',
        lastReview: new Date('2026-01-15'),
        notes: 'TCF-aligned where applicable',
      },
      {
        tenantId: tenant.id,
        topic: 'DSR / data export SLAs',
        regions: 'Global',
        status: 'active',
        lastReview: new Date('2025-11-01'),
        notes: '30-day export target',
      },
    ],
  })

  await prisma.aiContentJob.deleteMany({ where: { tenantId: tenant.id } })
  await prisma.aiContentJob.createMany({
    data: [
      {
        tenantId: tenant.id,
        name: 'Synopsis generation',
        model: 'gpt-4.1-mini',
        coverage: 'Premium catalog',
        qa: 'human_review',
        status: 'running',
      },
      {
        tenantId: tenant.id,
        name: 'Unsafe frame scan',
        model: 'vision-moderation-v2',
        coverage: 'UGC uploads',
        qa: 'automated',
        status: 'queued',
      },
    ],
  })

  await prisma.complianceOfficer.createMany({
    data: [
      {
        tenantId: tenant.id,
        role: 'chief_compliance',
        name: 'Priya Nair',
        email: 'compliance@demo.local',
        indiaResident: true,
      },
      {
        tenantId: tenant.id,
        role: 'nodal_contact',
        name: 'Rahul Verma',
        email: 'nodal@demo.local',
        indiaResident: true,
      },
      {
        tenantId: tenant.id,
        role: 'gro',
        name: 'Ananya Iyer',
        email: 'gro@demo.local',
        indiaResident: true,
      },
    ],
  })
}

main()
  .then(async () => prisma.$disconnect())
  .catch(async (err) => {
    console.error(err)
    await prisma.$disconnect()
    process.exit(1)
  })

