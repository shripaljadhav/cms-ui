import { Routes, Route, Navigate } from 'react-router-dom'
import GuestOnly from '../components/auth/GuestOnly'
import RequireAuth from '../components/auth/RequireAuth'
import RootRedirect from '../components/auth/RootRedirect'
import AuthLayout from '../layouts/AuthLayout'
import AppLayout from '../layouts/AppLayout'
import LoginPage from '../pages/auth/LoginPage'
import RegisterPage from '../pages/auth/RegisterPage'
import DashboardPage from '../pages/dashboard/DashboardPage'
import ContentLibraryPage from '../pages/content/ContentLibraryPage'
import CreateContentPage from '../pages/content/CreateContentPage'
import ContentDetailsPage from '../pages/content/ContentDetailsPage'
import EpisodeManagementPage from '../pages/content/EpisodeManagementPage'
import ProcessingDetailsPage from '../pages/content/ProcessingDetailsPage'
import AdConfigurationPage from '../pages/monetization/AdConfigurationPage'
import ModerationPage from '../pages/moderation/ModerationPage'
import UserManagementPage from '../pages/users/UserManagementPage'
import AnalyticsPage from '../pages/analytics/AnalyticsPage'
import NotificationsPage from '../pages/notifications/NotificationsPage'
import SubscriptionEntitlementPage from '../pages/monetization/SubscriptionEntitlementPage'
import ProductCataloguePage from '../pages/monetization/ProductCataloguePage'
import ProductPackPage from '../pages/monetization/ProductPackPage'
import CollectionsPage from '../pages/content/CollectionsPage'
import DiscoveryPage from '../pages/discovery/DiscoveryPage'
import RightsWindowsPage from '../pages/catalog/RightsWindowsPage'
import TaxonomyPage from '../pages/catalog/TaxonomyPage'
import LocalizationMatrixPage from '../pages/catalog/LocalizationMatrixPage'
import BundlesOffersPage from '../pages/catalog/BundlesOffersPage'
import IngestJobsPage from '../pages/pipeline/IngestJobsPage'
import TranscodeProfilesPage from '../pages/pipeline/TranscodeProfilesPage'
import QCQueuePage from '../pages/pipeline/QCQueuePage'
import StorageLifecyclePage from '../pages/pipeline/StorageLifecyclePage'
import DRMPlaybackPage from '../pages/distribution/DRMPlaybackPage'
import GeoPolicyPage from '../pages/distribution/GeoPolicyPage'
import LiveEPGPage from '../pages/distribution/LiveEPGPage'
import CatchupDVRPage from '../pages/distribution/CatchupDVRPage'
import CouponsPromotionsPage from '../pages/monetization/CouponsPromotionsPage'
import TaxInvoicingPage from '../pages/monetization/TaxInvoicingPage'
import FASTChannelsPage from '../pages/monetization/FASTChannelsPage'
import SSAIConfigPage from '../pages/monetization/SSAIConfigPage'
import RecommendationRulesPage from '../pages/personalization/RecommendationRulesPage'
import ViewerProfilesPage from '../pages/personalization/ViewerProfilesPage'
import RBACPage from '../pages/operations/RBACPage'
import AuditLogPage from '../pages/operations/AuditLogPage'
import PrivacyConsentPage from '../pages/compliance/PrivacyConsentPage'
import RegionalCompliancePage from '../pages/compliance/RegionalCompliancePage'
import TenantsPage from '../pages/platform/TenantsPage'
import FeatureFlagsPage from '../pages/platform/FeatureFlagsPage'
import WebhooksPage from '../pages/platform/WebhooksPage'
import IntegrationsHubPage from '../pages/platform/IntegrationsHubPage'
import QoEAnalyticsPage from '../pages/insights/QoEAnalyticsPage'
import RevenueInsightsPage from '../pages/insights/RevenueInsightsPage'
import AIContentOpsPage from '../pages/ai/AIContentOpsPage'
import IndiaComplianceDashboardPage from '../pages/compliance/IndiaComplianceDashboardPage'
import GROCaseManagementPage from '../pages/compliance/GROCaseManagementPage'
import ComplianceOfficersPage from '../pages/compliance/ComplianceOfficersPage'
import AccessibilityHubPage from '../pages/accessibility/AccessibilityHubPage'
import ReleaseCalendarPage from '../pages/catalog/ReleaseCalendarPage'
import LifecycleRulesPage from '../pages/catalog/LifecycleRulesPage'
import PartnersListPage from '../pages/platform/PartnersListPage'
import PartnerDetailPage from '../pages/platform/PartnerDetailPage'
import MultiCDNPage from '../pages/distribution/MultiCDNPage'
import CDNHealthPage from '../pages/distribution/CDNHealthPage'
import LiveEventsListPage from '../pages/distribution/LiveEventsListPage'
import LiveEventDetailPage from '../pages/distribution/LiveEventDetailPage'
import ApprovalsQueuePage from '../pages/operations/ApprovalsQueuePage'
import QAAutomationPage from '../pages/operations/QAAutomationPage'
import SystemHealthPage from '../pages/platform/SystemHealthPage'
import AdaptersCatalogPage from '../pages/platform/AdaptersCatalogPage'
import BreakGlassPage from '../pages/platform/BreakGlassPage'
import GlobalAuditPage from '../pages/platform/GlobalAuditPage'

export default function AppRouter() {
  return (
    <Routes>
      <Route path="/" element={<RootRedirect />} />
      <Route element={<AuthLayout />}>
        <Route
          path="/login"
          element={
            <GuestOnly>
              <LoginPage />
            </GuestOnly>
          }
        />
        <Route
          path="/register"
          element={
            <GuestOnly>
              <RegisterPage />
            </GuestOnly>
          }
        />
      </Route>

      <Route element={<RequireAuth />}>
      <Route element={<AppLayout />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/content" element={<ContentLibraryPage />} />
        <Route path="/content/create" element={<CreateContentPage />} />
        <Route path="/content/:id" element={<ContentDetailsPage />} />
        <Route path="/content/:id/episodes" element={<EpisodeManagementPage />} />
        <Route path="/content/:id/processing" element={<ProcessingDetailsPage />} />
        <Route path="/catalog/rights" element={<RightsWindowsPage />} />
        <Route path="/catalog/taxonomy" element={<TaxonomyPage />} />
        <Route path="/catalog/localization" element={<LocalizationMatrixPage />} />
        <Route path="/catalog/bundles" element={<BundlesOffersPage />} />
        <Route path="/catalog/calendar" element={<ReleaseCalendarPage />} />
        <Route path="/catalog/lifecycle" element={<LifecycleRulesPage />} />
        <Route path="/pipeline/ingest" element={<IngestJobsPage />} />
        <Route path="/pipeline/transcode" element={<TranscodeProfilesPage />} />
        <Route path="/pipeline/qc" element={<QCQueuePage />} />
        <Route path="/pipeline/storage" element={<StorageLifecyclePage />} />
        <Route path="/distribution/drm" element={<DRMPlaybackPage />} />
        <Route path="/distribution/geo" element={<GeoPolicyPage />} />
        <Route path="/distribution/live" element={<LiveEPGPage />} />
        <Route path="/distribution/catchup" element={<CatchupDVRPage />} />
        <Route path="/distribution/cdn" element={<MultiCDNPage />} />
        <Route path="/distribution/cdn/health" element={<CDNHealthPage />} />
        <Route path="/distribution/live-events" element={<LiveEventsListPage />} />
        <Route path="/distribution/live-events/:id" element={<LiveEventDetailPage />} />
        <Route path="/ads" element={<AdConfigurationPage />} />
        <Route path="/ad-catalogue" element={<Navigate to="/ads" replace />} />
        <Route path="/product-catalogue" element={<ProductCataloguePage />} />
        <Route path="/product-catalogue/:id" element={<ProductPackPage />} />
        <Route path="/subscriptions" element={<Navigate to="/product-catalogue" replace />} />
        <Route path="/monetization/billing" element={<SubscriptionEntitlementPage />} />
        <Route path="/short-form" element={<Navigate to="/content/create" replace />} />
        <Route path="/gamification" element={<Navigate to="/dashboard" replace />} />
        <Route path="/white-label" element={<Navigate to="/platform/tenants" replace />} />
        <Route path="/creator-dashboard" element={<Navigate to="/users" replace />} />
        <Route path="/moderation" element={<ModerationPage />} />
        <Route path="/users" element={<UserManagementPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/notifications" element={<NotificationsPage />} />
        <Route path="/subscriptions" element={<SubscriptionEntitlementPage />} />
        <Route path="/monetization/coupons" element={<CouponsPromotionsPage />} />
        <Route path="/monetization/tax" element={<TaxInvoicingPage />} />
        <Route path="/monetization/fast" element={<FASTChannelsPage />} />
        <Route path="/monetization/ssai" element={<SSAIConfigPage />} />
        <Route path="/collections" element={<CollectionsPage />} />
        <Route path="/discovery" element={<DiscoveryPage />} />
        <Route path="/personalization/rules" element={<RecommendationRulesPage />} />
        <Route path="/personalization/profiles" element={<ViewerProfilesPage />} />
        <Route path="/operations/rbac" element={<RBACPage />} />
        <Route path="/operations/audit" element={<AuditLogPage />} />
        <Route path="/operations/approvals" element={<ApprovalsQueuePage />} />
        <Route path="/operations/qa" element={<QAAutomationPage />} />
        <Route path="/compliance/privacy" element={<PrivacyConsentPage />} />
        <Route path="/compliance/regional" element={<RegionalCompliancePage />} />
        <Route path="/compliance/india" element={<IndiaComplianceDashboardPage />} />
        <Route path="/compliance/india/gro" element={<GROCaseManagementPage />} />
        <Route path="/compliance/india/officers" element={<ComplianceOfficersPage />} />
        <Route path="/platform/tenants" element={<TenantsPage />} />
        <Route path="/platform/flags" element={<FeatureFlagsPage />} />
        <Route path="/platform/webhooks" element={<WebhooksPage />} />
        <Route path="/platform/integrations" element={<IntegrationsHubPage />} />
        <Route path="/platform/partners" element={<PartnersListPage />} />
        <Route path="/platform/partners/:id" element={<PartnerDetailPage />} />
        <Route path="/platform/system-health" element={<SystemHealthPage />} />
        <Route path="/platform/adapters" element={<AdaptersCatalogPage />} />
        <Route path="/platform/break-glass" element={<BreakGlassPage />} />
        <Route path="/platform/global-audit" element={<GlobalAuditPage />} />
        <Route path="/insights/qoe" element={<QoEAnalyticsPage />} />
        <Route path="/insights/revenue" element={<RevenueInsightsPage />} />
        <Route path="/ai/ops" element={<AIContentOpsPage />} />
        <Route path="/accessibility" element={<AccessibilityHubPage />} />
      </Route>
      </Route>

      <Route path="*" element={<RootRedirect />} />
    </Routes>
  )
}
