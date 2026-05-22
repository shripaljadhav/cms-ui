/** Sidebar IA for a shipped product — task labels, no feature-catalog sprawl. */
export const productNavSections = [
  {
    id: 'overview',
    label: 'Overview',
    icon: 'dashboard',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: 'dashboard' },
      { label: 'Notifications', to: '/notifications', icon: 'notifications' },
    ],
  },
  {
    id: 'content',
    label: 'Content',
    icon: 'library',
    items: [
      { label: 'Library', to: '/content', icon: 'library' },
      { label: 'Create', to: '/content/create', icon: 'create' },
      { label: 'Collections', to: '/collections', icon: 'collections' },
    ],
  },
  {
    id: 'catalog',
    label: 'Catalog',
    icon: 'details',
    items: [
      { label: 'Rights', to: '/catalog/rights', icon: 'details' },
      { label: 'Taxonomy', to: '/catalog/taxonomy', icon: 'collections' },
      { label: 'Localization', to: '/catalog/localization', icon: 'whitelabel' },
      { label: 'Release calendar', to: '/catalog/calendar', icon: 'episodes' },
    ],
  },
  {
    id: 'pipeline',
    label: 'Pipeline',
    icon: 'processing',
    items: [
      { label: 'Ingest', to: '/pipeline/ingest', icon: 'processing' },
      { label: 'Transcode', to: '/pipeline/transcode', icon: 'processing' },
      { label: 'QC', to: '/pipeline/qc', icon: 'moderation' },
      { label: 'Storage', to: '/pipeline/storage', icon: 'library' },
    ],
  },
  {
    id: 'distribution',
    label: 'Distribution',
    icon: 'shortform',
    items: [
      { label: 'DRM', to: '/distribution/drm', icon: 'moderation' },
      { label: 'Geo policy', to: '/distribution/geo', icon: 'discovery' },
      { label: 'Live & EPG', to: '/distribution/live', icon: 'shortform' },
      { label: 'Catch-up & DVR', to: '/distribution/catchup', icon: 'episodes' },
      { label: 'CDN', to: '/distribution/cdn', icon: 'processing' },
      { label: 'Live events', to: '/distribution/live-events', icon: 'shortform' },
    ],
  },
  {
    id: 'growth',
    label: 'Monetization',
    icon: 'subscriptions',
    items: [
      { label: 'Product catalogue', to: '/product-catalogue', icon: 'subscriptions' },
      { label: 'Advertising', to: '/ads', icon: 'ads' },
      { label: 'Billing rails', to: '/monetization/billing', icon: 'subscriptions' },
      { label: 'Coupons', to: '/monetization/coupons', icon: 'subscriptions' },
      { label: 'Tax', to: '/monetization/tax', icon: 'whitelabel' },
      { label: 'FAST', to: '/monetization/fast', icon: 'ads' },
      { label: 'SSAI', to: '/monetization/ssai', icon: 'ads' },
    ],
  },
  {
    id: 'insights',
    label: 'Insights',
    icon: 'analytics',
    items: [
      { label: 'Analytics', to: '/analytics', icon: 'analytics' },
      { label: 'QoE', to: '/insights/qoe', icon: 'analytics' },
      { label: 'Revenue', to: '/insights/revenue', icon: 'analytics' },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    icon: 'moderation',
    items: [
      { label: 'Moderation', to: '/moderation', icon: 'moderation' },
      { label: 'Users', to: '/users', icon: 'users' },
      { label: 'Roles', to: '/operations/rbac', icon: 'users' },
      { label: 'Audit log', to: '/operations/audit', icon: 'details' },
      { label: 'Approvals', to: '/operations/approvals', icon: 'details' },
      { label: 'Test management', to: '/operations/qa', icon: 'analytics' },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: 'moderation',
    items: [
      { label: 'Privacy', to: '/compliance/privacy', icon: 'notifications' },
      { label: 'Regional', to: '/compliance/regional', icon: 'whitelabel' },
      { label: 'India', to: '/compliance/india', icon: 'moderation' },
    ],
  },
  {
    id: 'platform',
    label: 'Settings',
    icon: 'whitelabel',
    items: [
      { label: 'Organizations', to: '/platform/tenants', icon: 'whitelabel' },
      { label: 'Feature flags', to: '/platform/flags', icon: 'collections' },
      { label: 'Webhooks', to: '/platform/webhooks', icon: 'details' },
      { label: 'Integrations', to: '/platform/integrations', icon: 'discovery' },
      { label: 'Partners', to: '/platform/partners', icon: 'creator' },
    ],
  },
]
