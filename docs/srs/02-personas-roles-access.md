[← SRS index](README.md)

## 2) Personas, roles, and access model

### 2.1 Personas

- **SuperAdmin (Platform)**: manages tenants, platform-wide security, system health.
- **TenantAdmin**: manages tenant configuration, integrations, policies, users/roles.
- **ContentOps**: metadata, scheduling, publish workflows.
- **PipelineOps**: ingest/transcode/QC management, incident response.
- **DistributionOps**: DRM/geo/live/EPG policies, FAST scheduling.
- **Growth/AdsOps**: ad configuration, SSAI policies, experiments.
- **FinanceOps**: plans/coupons/tax/invoicing exports & reporting.
- **Moderator**: UGC moderation queues and escalations.
- **Data/Insights Analyst**: QoE and revenue dashboards, exports.

### 2.2 RBAC/ABAC requirements

**NFR-AUTH-01**: Every request must be associated with:

- authenticated **user identity** (or service identity)
- **tenant context** (unless explicitly platform-scoped)

**NFR-AUTH-02**: Authorization must support:

- RBAC (role → permissions)
- ABAC constraints (optional) such as region, catalog slice, time window.

**NFR-AUTH-03**: “Break-glass” administrative access must be time-bound and audited.

---

## 2.3 Role-based navigation (information architecture)

This section defines **what appears in the left navigation** for each major role, and what that role can do (high level). Detailed CRUD and workflows are defined in Section 5 and the module annexes.

### 2.3.1 Navigation principles

- **NAV-01**: Navigation is **role-aware** (RBAC/ABAC). Hidden modules must not be accessible by direct URL.
- **NAV-02**: Tenant-scoped roles never see platform-scoped pages (tenants list, platform-wide feature flags).
- **NAV-03**: A user can have multiple roles; navigation is the union of allowed modules.
- **NAV-04**: Every page has an explicit **permission requirement** and **audit behavior**.

### 2.3.2 SuperAdmin (Platform) navigation

- **Overview**
  - Dashboard (platform KPIs)
  - System health (services, queues, storage, error budgets)
- **Tenants**
  - Tenant list + onboarding wizard
  - Tenant quota/limits
  - Tenant domain/branding
  - Tenant secrets vault (KMS-backed in prod)
- **Identity & security**
  - SSO/SAML/OIDC configuration templates
  - SCIM provisioning settings
  - Break-glass access console
- **Platform governance**
  - Global audit log + exports
  - Global approval policies (sensitive changes)
- **Platform integrations**
  - Provider adapters catalog (DRM/ad/billing/search/warehouse)
  - Connector runtime health
- **Observability**
  - Alert policies
  - Incident timeline view

**Capabilities summary**

- Full platform CRUD (tenants, quotas, global policies).
- Cannot edit tenant content metadata unless explicitly granted break-glass access.

### 2.3.3 TenantAdmin navigation

- **Overview**: dashboard, notifications & engagement messaging
- **Analytics & insights**: analytics & reporting, QoE & playback health, revenue intelligence
- **Content & catalog**: library, create, collections, discovery, rights/windows, taxonomy, localization, bundles/offers, release calendar, lifecycle rules
- **Short-form & creator**: short-form studio, creator dashboard
- **Media pipeline**: ingest jobs, transcode profiles, QC queue, storage lifecycle
- **Accessibility**: caption & subtitle management, audio descriptions, ISL, compliance policy
- **Distribution**: DRM & keys, geo/VPN policy, live/EPG, catchup/DVR, multi-CDN configuration, live events
- **Monetization & ads**: ad configuration, subscriptions/entitlements, coupons, tax/invoicing, FAST, SSAI
- **Personalization**: recommendation rules & experiments, viewer profiles & locks
- **Engagement**: gamification center
- **Operations**: moderation, user management, RBAC, audit log
- **Compliance**: privacy/consent, regional compliance, India IT Rules 2021 (GRO, classification, officers)
- **Platform (tenant-scoped)**: white-label/branding, feature flags, webhooks, integrations hub, partner & syndication

**Capabilities summary**

- Tenant-wide CRUD, approvals, policy config, integration management.

### 2.3.4 ContentOps navigation

- Content & catalog (full)
- Insights (read)
- Pipeline (read; request retries via workflow)
- Ops audit (read)

**Capabilities summary**

- Metadata CRUD, scheduling, publishing requests; cannot change security/DRM/tax without approvals.

### 2.3.5 PipelineOps navigation

- Media pipeline (full)
- Content (read)
- Insights QoE (read)
- Audit log (read)

**Capabilities summary**

- Create/retry/cancel jobs, manage profiles, QC overrides (with approvals).

### 2.3.6 DistributionOps navigation

- Distribution (full)
- Live/EPG/FAST (full)
- Content (read)
- Audit log (read)

### 2.3.7 Growth/AdsOps navigation

- Monetization & ads (full)
- Insights (read)
- Content (read)
- Audit log (read)

### 2.3.8 FinanceOps navigation

- Subscriptions/entitlements (full)
- Coupons (full)
- Tax & invoicing (full)
- Revenue intelligence (full)
- Audit log (read)

### 2.3.9 Moderator navigation

- Moderation (full)
- Content (limited read)
- Audit log (read)

### 2.3.10 Data/Insights Analyst navigation

- Insights: QoE analytics (full)
- Insights: Revenue intelligence (full)
- Analytics & reporting (full)
- Content (read)
- Audit log (read)

**Capabilities summary**

- Full read access to QoE and revenue dashboards, drill-downs, exports, and scheduled reports. Cannot modify content, pipeline, or monetization configuration.

### 2.3.11 Feature overview by navigation area (for presentations)

The subsections **2.3.2–2.3.10** say *who* sees *which* modules. This subsection says **what those modules are for** in plain language—**the job each area helps teams do**, not delivery status.

- **Dashboard** — A morning briefing: how big the catalog is, what is publishing or processing, how money and health signals look, and where to click next.
- **Notifications & engagement messaging** — Surfaces tasks, alerts, and campaign or ops messages so people act without living in email.
- **Analytics & reporting** — Answers “how are we doing?” with scheduled and exploratory reports across catalog, viewing, and business metrics.
- **QoE & playback health** — Answers “is playback good?” with startup, rebuffer, error, and device/region views so distribution and ops can investigate.
- **Revenue intelligence** — Answers “how do we earn?” with SVOD/TVOD/AVOD mix, renewals, and finance-friendly cuts of the data.
- **Content library** — Find and open any title; see status, region, and merchandising hooks at a glance.
- **Create content** — Stand up new titles (movies, series, episodes, short-form, etc.) with metadata, media, and publishing workflow.
- **App rails & collections** — Curate the rows viewers see in the app: Top 10–style lists, live channel strips, mixed carousels, with order and per-slot presentation.
- **Discovery** — Shape how titles surface beyond manual rails (e.g. editorial boosts, category shelves) so product can balance human and algorithmic surfaces.
- **Short-form studio & creator dashboard** — Run short-form and creator-supplied clips through intake, review hooks, and attachment to the catalog.
- **Rights & windows** — Define **where** and **when** a title may be offered (regions, contract dates, holdbacks) so playback and legal stay aligned.
- **Taxonomies & tags** — Keep genres, tags, and structured labels consistent so search, filters, and recommendations have a clean vocabulary.
- **Localization matrix** — Track and edit per-locale metadata and subtitle/audio coverage so global launches stay coherent.
- **Bundles & offers** — Package titles or windows for storefront promos and merchandising stories.
- **Release calendar** — Plan release dates and visibility windows so marketing, ops, and legal share one timeline.
- **Lifecycle rules** — Automate what happens over time (e.g. archive, unpublish, window transitions) so large catalogs do not need hand-tweaks forever.
- **Accessibility hub** — Govern captions, subtitles, audio description, sign-language/ISL assets, and accessibility policy so regulated and inclusive playback requirements are visible in one place.
- **Ingest jobs** — See and manage work coming into the media factory (uploads, live-to-VOD packaging requests, retries).
- **Transcode profiles** — Define encode ladders and targets (bitrates, resolutions, codecs) that jobs apply consistently.
- **QC queue** — Hold or release titles based on loudness, black frames, and other quality gates before publish.
- **Storage & lifecycle** — Move assets across hot/warm/cold/archive tiers on rules so cost and compliance stay under control.
- **DRM & keys** — Configure which DRM technologies and security levels apply to which devices and content classes.
- **Geo & VPN policy** — Allow, block, or steer playback by country and VPN signals; support travel and portability storylines.
- **Live & EPG** — Run linear channels and an electronic program guide so viewers know what is on and when.
- **Catch-up & DVR** — Set how long replays are available and how recording-style windows work per region or product.
- **Multi-CDN configuration** — Choose primary and standby CDNs, routing rules, and per-title overrides so delivery stays fast and resilient.
- **CDN health** — Watch error rates, latency, failover events, and steering signals so ops can react before viewers churn.
- **Live events** — Operate one-off streams: pre-show checklist, go live, live metrics and incidents, post-show archive and VOD handoff.
- **Ad configuration** — Set up ad products, creatives, and how they tie into playback and policy.
- **Subscriptions & entitlements** — Define plans, who gets what, concurrency, downloads, and regional constraints.
- **Payment rails & tax rails** — Describe how billing and tax presentation map to products and regions (finance-aligned configuration).
- **Coupons & promos** — Time-bound and capped incentives without rewriting catalog rows.
- **FAST channels** — Schedule free ad-supported linear experiences (loops, slates, ad break patterns).
- **SSAI & ad breaks** — Govern server-side ad insertion and break patterns for live and VOD where SSAI applies.
- **Gamification** — Points, badges, challenges, and rewards to deepen engagement beyond passive viewing.
- **Recommendation rules & experiments** — Tune how algorithms rank and diversify titles, and run controlled experiments on those strategies.
- **Viewer profiles & locks** — Configure household profiles, kids experiences, and parental controls that playback honors.
- **Moderation** — Review flagged or risky content and escalate or clear it with an audit trail.
- **User management** — Invite, disable, and assign people across the tenant.
- **Roles (RBAC)** — Map job functions to permissions so NAV principles and least-privilege hold.
- **Audit log** — See who changed what, when—essential for compliance and incident response.
- **Approval queue** — Route sensitive changes (geo, DRM, tax, flags, etc.) through review before they go live.
- **Privacy & consent** — Record and honor consent and data-subject expectations tied to the service.
- **Regional compliance** — Configure obligations that vary by market beyond a single “global default.”
- **India IT Rules (GRO, classification, officers)** — Run grievance workflows, content classification, and officer rostering where Indian regulation applies.
- **White-label & branding** — Tenant look-and-feel and domains so each customer’s CMS and apps feel like their brand.
- **Organizations (tenants)** — Onboard and govern customer workspaces, quotas, and isolation at platform level.
- **Feature flags** — Turn capabilities on or off safely for rollout and experimentation.
- **Webhooks & integrations hub** — Notify external systems and connect adapters (DRM, ads, billing, data warehouse) with observable health.
- **Partners & syndication** — Manage syndication feeds, agreements, and delivery to third-party platforms.
- **System health & adapters catalog** — See whether the control plane and registered integrations are healthy; browse supported adapter types.
- **Break-glass & global audit** — Controlled emergency access and cross-tenant audit views for platform operators only.
- **AI & automation** — Speed up repetitive CMS work (metadata suggestions, tagging helpers, ops playbooks) with human oversight.

---

