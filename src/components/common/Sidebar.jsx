import { useEffect, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { filterNavSectionsForDemo } from '../../config/demoFlow'
import { useDemoFlow } from '../../context/DemoFlowContext'
import { PRODUCT_UI } from '../../config/productUi'
import { productNavSections } from '../../config/productNav'
import { H } from '../../lib/fieldHints'

function Icon({ name }) {
  const icons = {
    dashboard: (
      <path d="M4 4h7v7H4V4Zm9 0h7v4h-7V4ZM13 10h7v10h-7V10ZM4 13h7v7H4v-7Z" />
    ),
    analytics: (
      <path d="M5 18V9m7 9V5m7 13v-7M3 20h18" />
    ),
    notifications: (
      <path d="M12 4a4 4 0 0 1 4 4v2.5c0 1.1.4 2.1 1.1 2.9l1.1 1.3V16H5.8v-1.3l1.1-1.3A4.5 4.5 0 0 0 8 10.5V8a4 4 0 0 1 4-4Zm-2 14a2 2 0 0 0 4 0" />
    ),
    library: (
      <path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H20v16.5a1.5 1.5 0 0 0-1.5-1.5H7.5A2.5 2.5 0 0 0 5 20.5v-15Z" />
    ),
    create: (
      <path d="M12 5v14M5 12h14" />
    ),
    collections: (
      <path d="M4 6h16M4 12h16M4 18h10" />
    ),
    discovery: (
      <path d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
    ),
    shortform: (
      <path d="M8 4h8v16H8V4Zm-3 3h2v10H5V7Zm12 0h2v10h-2V7Z" />
    ),
    creator: (
      <path d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm-7 8a7 7 0 0 1 14 0" />
    ),
    ads: (
      <path d="M4 12h5l7-5v10l-7-5H4v-2Zm12 3.5a4 4 0 0 0 0-7" />
    ),
    subscriptions: (
      <path d="M12 3v18M7 7.5A3.5 3.5 0 0 1 10.5 4h3A3.5 3.5 0 0 1 17 7.5c0 4.5-10 2.5-10 7A3.5 3.5 0 0 0 10.5 18h3A3.5 3.5 0 0 0 17 14.5" />
    ),
    gamification: (
      <path d="M8 4h8v3a3 3 0 0 0 3 3h1v2a6 6 0 0 1-6 6v2h3v2H7v-2h3v-2a6 6 0 0 1-6-6v-2h1a3 3 0 0 0 3-3V4Zm10 2h2v2a3 3 0 0 1-3 3h-1" />
    ),
    moderation: (
      <path d="M12 3 5 6v5c0 4.2 2.8 8.1 7 10 4.2-1.9 7-5.8 7-10V6l-7-3Zm-3 9 2 2 4-4" />
    ),
    users: (
      <path d="M9 11a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm6 1a3 3 0 1 0-2.8-4H12m-8 12a5 5 0 0 1 10 0m2 0a4 4 0 0 1 4-4" />
    ),
    whitelabel: (
      <path d="M4 5h16v14H4V5Zm3 3h10m-10 4h6m-6 4h4" />
    ),
    details: (
      <path d="M7 4h10l3 3v13H4V4h3Zm1 5h8m-8 4h8m-8 4h5" />
    ),
    episodes: (
      <path d="M5 6h14M5 12h14M5 18h14M4 6h.01M4 12h.01M4 18h.01" />
    ),
    processing: (
      <path d="M12 3v4m0 10v4m9-9h-4M7 12H3m15.36 6.36-2.83-2.83M8.47 8.47 5.64 5.64m12.72 0-2.83 2.83M8.47 15.53l-2.83 2.83" />
    ),
    chevron: (
      <path d="m9 6 6 6-6 6" />
    ),
    search: (
      <path d="m21 21-4.35-4.35M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15Z" />
    ),
  }

  return (
    <svg viewBox="0 0 24 24" className="sidebar-icon-svg" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {icons[name] ?? icons.library}
    </svg>
  )
}

const demoNavSections = [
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
    id: 'insights',
    label: 'Insights',
    icon: 'analytics',
    items: [
      { label: 'Analytics', to: '/analytics', icon: 'analytics' },
      { label: 'QoE & playback health', to: '/insights/qoe', icon: 'analytics' },
      { label: 'Revenue intelligence', to: '/insights/revenue', icon: 'analytics' },
    ],
  },
  {
    id: 'content',
    label: 'Content & catalog',
    icon: 'library',
    items: [
      { label: 'Content Library', to: '/content', icon: 'library' },
      { label: 'Create Content', to: '/content/create', icon: 'create' },
      { label: 'App rails & collections', to: '/collections', icon: 'collections' },
      { label: 'Discovery', to: '/discovery', icon: 'discovery' },
      { label: 'Short-Form Studio', to: '/short-form', icon: 'shortform' },
      { label: 'Creator Dashboard', to: '/creator-dashboard', icon: 'creator' },
      { label: 'Rights & windows', to: '/catalog/rights', icon: 'details' },
      { label: 'Taxonomies & tags', to: '/catalog/taxonomy', icon: 'collections' },
      { label: 'Localization matrix', to: '/catalog/localization', icon: 'whitelabel' },
      { label: 'Bundles & offers', to: '/catalog/bundles', icon: 'subscriptions' },
      { label: 'Release calendar', to: '/catalog/calendar', icon: 'episodes' },
      { label: 'Lifecycle rules', to: '/catalog/lifecycle', icon: 'collections' },
    ],
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    icon: 'whitelabel',
    items: [{ label: 'Accessibility hub', to: '/accessibility', icon: 'whitelabel' }],
  },
  {
    id: 'pipeline',
    label: 'Media pipeline',
    icon: 'processing',
    items: [
      { label: 'Ingest jobs', to: '/pipeline/ingest', icon: 'processing' },
      { label: 'Transcode profiles', to: '/pipeline/transcode', icon: 'processing' },
      { label: 'QC queue', to: '/pipeline/qc', icon: 'moderation' },
      { label: 'Storage & lifecycle', to: '/pipeline/storage', icon: 'library' },
    ],
  },
  {
    id: 'distribution',
    label: 'Distribution',
    icon: 'shortform',
    items: [
      { label: 'DRM & keys', to: '/distribution/drm', icon: 'moderation' },
      { label: 'Geo & VPN policy', to: '/distribution/geo', icon: 'discovery' },
      { label: 'Live & EPG', to: '/distribution/live', icon: 'shortform' },
      { label: 'Catch-up & DVR', to: '/distribution/catchup', icon: 'episodes' },
      { label: 'Multi-CDN', to: '/distribution/cdn', icon: 'processing' },
      { label: 'CDN health', to: '/distribution/cdn/health', icon: 'analytics' },
      { label: 'Live events', to: '/distribution/live-events', icon: 'shortform' },
    ],
  },
  {
    id: 'growth',
    label: 'Monetization & ads',
    icon: 'subscriptions',
    items: [
      { label: 'Advertising', to: '/ads', icon: 'ads' },
      { label: 'Subscriptions', to: '/subscriptions', icon: 'subscriptions' },
      { label: 'Payment rails', to: '/subscriptions#payment-rails', icon: 'subscriptions' },
      { label: 'Coupons & promos', to: '/monetization/coupons', icon: 'subscriptions' },
      { label: 'Tax & invoicing', to: '/monetization/tax', icon: 'whitelabel' },
      { label: 'Tax rails', to: '/monetization/tax#tax-rails', icon: 'whitelabel' },
      { label: 'FAST channels', to: '/monetization/fast', icon: 'ads' },
      { label: 'SSAI & ad breaks', to: '/monetization/ssai', icon: 'ads' },
      { label: 'Gamification', to: '/gamification', icon: 'gamification' },
    ],
  },
  {
    id: 'personalization',
    label: 'Personalization',
    icon: 'discovery',
    items: [
      { label: 'Recommendation rules', to: '/personalization/rules', icon: 'discovery' },
      { label: 'Viewer profiles', to: '/personalization/profiles', icon: 'users' },
    ],
  },
  {
    id: 'operations',
    label: 'Operations',
    icon: 'moderation',
    items: [
      { label: 'Moderation', to: '/moderation', icon: 'moderation' },
      { label: 'User management', to: '/users', icon: 'users' },
      { label: 'Roles (RBAC)', to: '/operations/rbac', icon: 'users' },
      { label: 'Audit log', to: '/operations/audit', icon: 'details' },
      { label: 'Approval queue', to: '/operations/approvals', icon: 'details' },
    ],
  },
  {
    id: 'compliance',
    label: 'Compliance',
    icon: 'moderation',
    items: [
      { label: 'Privacy & consent', to: '/compliance/privacy', icon: 'notifications' },
      { label: 'Regional compliance', to: '/compliance/regional', icon: 'whitelabel' },
      { label: 'India compliance', to: '/compliance/india', icon: 'moderation' },
      { label: 'GRO cases (India)', to: '/compliance/india/gro', icon: 'moderation' },
      { label: 'India officers', to: '/compliance/india/officers', icon: 'users' },
    ],
  },
  {
    id: 'platform',
    label: 'Platform',
    icon: 'whitelabel',
    items: [
      { label: 'White-label & branding', to: '/white-label', icon: 'whitelabel' },
      { label: 'Organizations', to: '/platform/tenants', icon: 'whitelabel' },
      { label: 'Feature flags', to: '/platform/flags', icon: 'collections' },
      { label: 'Webhooks', to: '/platform/webhooks', icon: 'details' },
      { label: 'Integrations hub', to: '/platform/integrations', icon: 'discovery' },
      { label: 'Partners & syndication', to: '/platform/partners', icon: 'creator' },
      { label: 'System health', to: '/platform/system-health', icon: 'processing' },
      { label: 'Adapters catalog', to: '/platform/adapters', icon: 'discovery' },
      { label: 'Break-glass', to: '/platform/break-glass', icon: 'moderation' },
      { label: 'Global audit', to: '/platform/global-audit', icon: 'details' },
    ],
  },
  {
    id: 'ai',
    label: 'AI & automation',
    icon: 'gamification',
    items: [{ label: 'AI content ops', to: '/ai/ops', icon: 'gamification' }],
  },
]

const baseSections = PRODUCT_UI ? productNavSections : demoNavSections

function buildCurrentAssetSection(pathname) {
  const match = pathname.match(/^\/content\/(CNT-\d+)(?:\/(episodes|processing))?$/)

  if (!match) {
    return null
  }

  const contentId = match[1]

  return {
    id: 'current-asset',
    label: 'Current title',
    icon: 'details',
    items: [
      { label: 'Title details', to: `/content/${contentId}`, icon: 'details' },
      { label: 'Episode Management', to: `/content/${contentId}/episodes`, icon: 'episodes' },
      { label: 'Processing Details', to: `/content/${contentId}/processing`, icon: 'processing' },
    ],
  }
}

function normalizeMenuQuery(q) {
  return q.trim().toLowerCase()
}

/** Filter sidebar sections/items by label; keeps section if its title matches or any item matches. */
function filterMenuSections(sections, query) {
  const n = normalizeMenuQuery(query)
  if (!n) return sections

  return sections
    .map((section) => {
      const sectionMatches = normalizeMenuQuery(section.label).includes(n)
      const items = section.items.filter(
        (item) => sectionMatches || normalizeMenuQuery(item.label).includes(n),
      )
      if (items.length === 0) return null
      return { ...section, items }
    })
    .filter(Boolean)
}

export default function Sidebar() {
  const location = useLocation()
  const { demoFlowOnly, setDemoFlowOnly } = useDemoFlow()
  const [menuSearch, setMenuSearch] = useState('')

  const sections = useMemo(() => {
    const currentAssetSection = buildCurrentAssetSection(location.pathname)
    return currentAssetSection ? [...baseSections, currentAssetSection] : baseSections
  }, [location.pathname])

  const demoFilteredSections = useMemo(
    () => filterNavSectionsForDemo(sections, PRODUCT_UI && demoFlowOnly),
    [sections, demoFlowOnly],
  )

  const filteredSections = useMemo(
    () => filterMenuSections(demoFilteredSections, menuSearch),
    [demoFilteredSections, menuSearch],
  )
  const searchActive = Boolean(normalizeMenuQuery(menuSearch))

  const [openSections, setOpenSections] = useState(() =>
    Object.fromEntries(baseSections.map((section) => [section.id, true])),
  )

  useEffect(() => {
    setOpenSections((current) => {
      const next = { ...current }

      sections.forEach((section) => {
        if (!(section.id in next)) {
          next[section.id] = true
        }

        const hasActiveItem = section.items.some((item) => item.to === location.pathname)
        if (hasActiveItem) {
          next[section.id] = true
        }
      })

      Object.keys(next).forEach((key) => {
        if (!sections.some((section) => section.id === key)) {
          delete next[key]
        }
      })

      return next
    })
  }, [location.pathname, sections])

  const toggleSection = (sectionId) => {
    setOpenSections((current) => ({
      ...current,
      [sectionId]: !current[sectionId],
    }))
  }

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <div className="brand-mark" />
        <div>
          <p className="brand-caption">OTT CMS</p>
          <h2>{PRODUCT_UI ? 'Studio' : 'Control Center'}</h2>
        </div>
      </div>

      <div className={`sidebar-menu-search ${PRODUCT_UI ? 'sidebar-menu-search--compact' : ''}`}>
        {PRODUCT_UI ? (
          <span className="sidebar-menu-search-glyph" aria-hidden="true">
            <Icon name="search" />
          </span>
        ) : (
          <span className="sidebar-menu-search-icon" aria-hidden="true">
            <Icon name="search" />
          </span>
        )}
        <input
          type="text"
          role="search"
          className="sidebar-menu-search-input"
          placeholder={PRODUCT_UI ? 'Filter menu' : 'Search menu…'}
          value={menuSearch}
          onChange={(e) => setMenuSearch(e.target.value)}
          aria-label="Search menu"
          autoComplete="off"
          spellCheck="false"
        />
      </div>

      <div className="sidebar-rail">
        <nav className="sidebar-nav">
          {filteredSections.length === 0 ? (
            <p className="sidebar-menu-search-empty" role="status">
              No menu items match &ldquo;{menuSearch.trim()}&rdquo;.
            </p>
          ) : PRODUCT_UI ? (
            filteredSections.map((section) => (
              <div key={section.id} className="sidebar-group">
                <p className="sidebar-group-label">{section.label}</p>
                {section.items.map((item) => (
                  <NavLink
                    key={`${section.id}-${item.label}-${item.to}`}
                    to={item.to}
                    end
                    className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                  >
                    <span className="nav-item-icon">
                      <Icon name={item.icon} />
                    </span>
                    <span className="nav-item-label">{item.label}</span>
                  </NavLink>
                ))}
              </div>
            ))
          ) : (
            filteredSections.map((section) => {
              const isOpen = searchActive || openSections[section.id]
              const hasActiveChild = section.items.some((item) => item.to === location.pathname)

              return (
                <div key={section.id} className={`sidebar-section ${hasActiveChild ? 'active-section' : ''}`}>
                  <button
                    type="button"
                    className={`sidebar-section-button ${hasActiveChild ? 'active-group' : ''}`}
                    onClick={() => toggleSection(section.id)}
                    disabled={searchActive}
                    title={searchActive ? 'Clear menu search to collapse groups' : undefined}
                    aria-expanded={isOpen}
                  >
                    <div className="sidebar-section-meta">
                      <span className="sidebar-icon-shell">
                        <Icon name={section.icon} />
                      </span>
                      <div>
                        <span className="sidebar-section-label">{section.label}</span>
                        <span className="sidebar-section-count">{section.items.length} items</span>
                      </div>
                    </div>

                    <span className={`sidebar-section-arrow ${isOpen ? 'open' : ''}`}>
                      <Icon name="chevron" />
                    </span>
                  </button>

                  {isOpen && (
                    <div className="sidebar-subnav">
                      {section.items.map((item) => (
                        <NavLink
                          key={`${section.id}-${item.label}-${item.to}`}
                          to={item.to}
                          end
                          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                        >
                          <span className="nav-item-icon">
                            <Icon name={item.icon} />
                          </span>
                          <span className="nav-item-label">{item.label}</span>
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )
            })
          )}
        </nav>
      </div>

      {PRODUCT_UI ? (
        <div className="sidebar-demo-panel">
          <label className="sidebar-demo-toggle" title={H.sidebar.demoFlowOnly}>
            <input
              type="checkbox"
              checked={demoFlowOnly}
              onChange={(e) => setDemoFlowOnly(e.target.checked)}
            />
            <span>Demo flow only</span>
          </label>
        </div>
      ) : null}
    </aside>
  )
}
