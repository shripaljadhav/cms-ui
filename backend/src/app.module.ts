import { Module } from '@nestjs/common'
import { ConfigModule } from '@nestjs/config'
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core'
import { AccessibilityController } from './accessibility/accessibility.controller'
import { AccessibilityService } from './accessibility/accessibility.service'
import { AdsPreviewController } from './ads/ads-preview.controller'
import { AdsPreviewService } from './ads/ads-preview.service'
import { AiController } from './ai/ai.controller'
import { AnalyticsController } from './analytics/analytics.controller'
import { ApprovalsController } from './approvals/approvals.controller'
import { ApprovalsService } from './approvals/approvals.service'
import { CatalogController } from './catalog/catalog.controller'
import { ComplianceController } from './compliance/compliance.controller'
import { ComplianceService } from './compliance/compliance.service'
import { PrivacyController } from './compliance/privacy.controller'
import { AuditController } from './audit/audit.controller'
import { AuditInterceptor } from './audit/audit.interceptor'
import { AuthModule } from './auth/auth.module'
import { JwtAuthGuard } from './auth/jwt.guard'
import { TenantStatusGuard } from './auth/tenant-status.guard'
import { CollectionsController } from './collections/collections.controller'
import { CollectionsService } from './collections/collections.service'
import { ContentController } from './content/content.controller'
import { ContentService } from './content/content.service'
import { CdnController } from './distribution/cdn.controller'
import { DistributionController } from './distribution/distribution.controller'
import { LiveEventsController } from './distribution/live-events.controller'
import { PlaybackEvaluationService } from './distribution/playback-evaluation.service'
import { EngagementController } from './engagement/engagement.controller'
import { EngagementService } from './engagement/engagement.service'
import { FeaturesController } from './features/features.controller'
import { FeaturesService } from './features/features.service'
import { ModerationController } from './moderation/moderation.controller'
import { HealthController } from './health.controller'
import { IamController } from './iam/iam.controller'
import { IamService } from './iam/iam.service'
import { InsightsController } from './insights/insights.controller'
import { InsightsService } from './insights/insights.service'
import { MonetizationController } from './monetization/monetization.controller'
import { ProductPacksController } from './monetization/product-packs.controller'
import { ProductPacksService } from './monetization/product-packs.service'
import { NotificationsController } from './notifications/notifications.controller'
import { PersonalizationController } from './personalization/personalization.controller'
import { PersonalizationService } from './personalization/personalization.service'
import { RightsController } from './rights/rights.controller'
import { RightsService } from './rights/rights.service'
import { PipelineController } from './pipeline/pipeline.controller'
import { PipelineService } from './pipeline/pipeline.service'
import { UploadController } from './pipeline/upload.controller'
import { PartnersController } from './platform/partners.controller'
import { PlatformController } from './platform/platform.controller'
import { PlatformTenantController } from './platform/platform-tenant.controller'
import { PlatformOpsController } from './platform/platform-ops.controller'
import { TenantQuotaService } from './platform/tenant-quota.service'
import { WebhookDispatcher } from './platform/webhook-dispatcher'
import { WebhooksService } from './platform/webhooks.service'
import { PrismaService } from './prisma/prisma.service'
import { PipelineGateway } from './realtime/pipeline.gateway'
import { QaController } from './qa/qa.controller'
import { QaService } from './qa/qa.service'
import { RbacGuard } from './rbac/rbac.guard'

@Module({
  imports: [ConfigModule.forRoot({ isGlobal: true }), AuthModule],
  controllers: [
    HealthController,
    ContentController,
    CollectionsController,
    RightsController,
    AuditController,
    FeaturesController,
    PipelineController,
    UploadController,
    DistributionController,
    CdnController,
    LiveEventsController,
    MonetizationController,
    ProductPacksController,
    InsightsController,
    PlatformController,
    PlatformTenantController,
    PlatformOpsController,
    PartnersController,
    IamController,
    ModerationController,
    ApprovalsController,
    EngagementController,
    PersonalizationController,
    AccessibilityController,
    ComplianceController,
    PrivacyController,
    CatalogController,
    NotificationsController,
    AnalyticsController,
    AiController,
    AdsPreviewController,
    QaController,
  ],
  providers: [
    PrismaService,
    AdsPreviewService,
    ContentService,
    CollectionsService,
    RightsService,
    PipelineService,
    IamService,
    ApprovalsService,
    EngagementService,
    PersonalizationService,
    AccessibilityService,
    ComplianceService,
    PipelineGateway,
    InsightsService,
    ProductPacksService,
    FeaturesService,
    WebhooksService,
    WebhookDispatcher,
    TenantQuotaService,
    PlaybackEvaluationService,
    QaService,
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: TenantStatusGuard },
    { provide: APP_GUARD, useClass: RbacGuard },
    { provide: APP_INTERCEPTOR, useClass: AuditInterceptor },
  ],
})
export class AppModule {}

