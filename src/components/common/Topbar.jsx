import { useLocation, useNavigate } from 'react-router-dom'
import { isDemoFlowRoute } from '../../config/demoFlow'
import { useAuth } from '../../context/AuthContext'
import { useDemoFlow } from '../../context/DemoFlowContext'
import { PRODUCT_UI } from '../../config/productUi'

const STATIC_TITLES = [
  ['/dashboard', 'Dashboard'],
  ['/content', 'Content Library'],
  ['/content/create', 'Create Content'],
  ['/collections', 'Collections'],
  ['/ads', 'Advertising'],
  ['/product-catalogue', 'Product catalogue'],
  ['/ad-catalogue', 'Advertising'],
  ['/subscriptions', 'Product catalogue'],
  ['/moderation', 'Moderation'],
  ['/users', 'Users'],
  ['/analytics', 'Analytics'],
  ['/notifications', 'Notifications'],
  ['/catalog/rights', 'Rights'],
  ['/catalog/taxonomy', 'Taxonomy'],
  ['/catalog/localization', 'Localization'],
  ['/pipeline/ingest', 'Ingest'],
  ['/pipeline/transcode', 'Transcode'],
  ['/pipeline/qc', 'QC'],
  ['/pipeline/storage', 'Storage'],
  ['/distribution/drm', 'DRM'],
  ['/distribution/geo', 'Geo policy'],
  ['/distribution/live', 'Live & EPG'],
  ['/distribution/catchup', 'Catch-up & DVR'],
  ['/monetization/coupons', 'Coupons'],
  ['/monetization/tax', 'Tax'],
  ['/monetization/fast', 'FAST'],
  ['/monetization/ssai', 'SSAI'],
  ['/operations/rbac', 'Roles'],
  ['/operations/audit', 'Audit log'],
  ['/operations/qa', 'Test management'],
  ['/compliance/privacy', 'Privacy'],
  ['/compliance/regional', 'Regional'],
  ['/platform/tenants', 'Organizations'],
  ['/platform/flags', 'Feature flags'],
  ['/platform/webhooks', 'Webhooks'],
  ['/platform/integrations', 'Integrations'],
  ['/insights/qoe', 'QoE'],
  ['/insights/revenue', 'Revenue'],
]

function getTitle(pathname) {
  const direct = STATIC_TITLES.find(([path]) => path === pathname)
  if (direct) return direct[1]

  if (pathname.endsWith('/episodes')) return 'Episodes'
  if (pathname.endsWith('/processing')) return 'Processing details'
  if (pathname.startsWith('/content/')) return 'Title'

  return 'OTT CMS'
}

function initialsFromEmail(email) {
  if (!email) return '?'
  const local = email.split('@')[0] ?? ''
  const parts = local.split(/[._-]+/).filter(Boolean)
  if (parts.length >= 2) return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  return local.slice(0, 2).toUpperCase() || '?'
}

export default function Topbar() {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, tenant, tenantName, role, logout } = useAuth()
  const { demoFlowOnly } = useDemoFlow()
  const offDemoRoute = demoFlowOnly && !isDemoFlowRoute(location.pathname)

  const handleSignOut = () => {
    logout()
    navigate('/login', { replace: true })
  }

  const tenantLabel = tenantName ? `${tenantName}` : tenant ?? 'Tenant'

  return (
    <header className={`topbar ${offDemoRoute ? 'topbar--with-banner' : ''}`}>
      <div className="topbar-main">
        <div>
          <p className="topbar-caption">{tenantLabel}</p>
          <h1 className="topbar-title">{getTitle(location.pathname)}</h1>
        </div>

      <div className="topbar-right">
        <button
          type="button"
          className={`secondary-btn topbar-btn ${PRODUCT_UI ? 'topbar-btn--icon' : ''}`}
          onClick={() => navigate('/collections')}
          title="Search"
          aria-label="Search"
        >
          {PRODUCT_UI ? (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
          ) : (
            'Search'
          )}
        </button>
        <button
          type="button"
          className={`secondary-btn topbar-btn ${PRODUCT_UI ? 'topbar-btn--icon' : ''}`}
          onClick={() => navigate(demoFlowOnly ? '/moderation' : '/notifications')}
          title={demoFlowOnly ? 'Moderation queue' : 'Notifications'}
          aria-label={demoFlowOnly ? 'Moderation queue' : 'Notifications'}
        >
          {PRODUCT_UI ? (
            <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M15 17h5l-1.4-1.4A6 6 0 0 0 18 9V6a6 6 0 0 0-12 0v3a6 6 0 0 0 1.6 4.2L6 17h5" />
            </svg>
          ) : (
            'Notifications'
          )}
        </button>
        <div className="topbar-user">
          {!PRODUCT_UI ? (
            <div>
              <p className="topbar-user-email">{user?.email}</p>
              {role?.name ? <p className="topbar-user-role">{role.name}</p> : null}
            </div>
          ) : (
            <p className="topbar-user-email" title={user?.email}>
              {role?.name ?? user?.email}
            </p>
          )}
          <div className="user-avatar topbar-user-avatar" title={user?.email}>
            {initialsFromEmail(user?.email)}
          </div>
        </div>
        <button type="button" className="secondary-btn topbar-btn" onClick={handleSignOut}>
          {PRODUCT_UI ? 'Out' : 'Sign out'}
        </button>
      </div>
      </div>
      {offDemoRoute ? (
        <p className="topbar-demo-banner" role="status">
          This screen is not in the demo flow checklist. Uncheck <strong>Demo flow only</strong> in the sidebar to
          open all modules, or go to{' '}
          <button type="button" className="text-action" onClick={() => navigate('/dashboard')}>
            Dashboard
          </button>
          .
        </p>
      ) : null}
    </header>
  )
}
