[← SRS index](README.md)

## 11) UI specification (screen-by-screen “what we will build”)

**Rule UI-01**: Every screen listed here must be **backend-driven** (no runtime hardcoded datasets).  
**Rule UI-02**: Every primary action is a mutation and is **audited**.  
**Rule UI-03**: Every screen defines the **required permission(s)**.

### 11.1 Authentication

#### Screen: Login (`/login`)

- **Primary users**: all roles
- **Capabilities**
  - Sign in (email/password for dev)
  - SSO entry points (OIDC/SAML in enterprise)
- **Primary actions**
  - `POST /api/auth/login` → stores access token, tenant context
- **Acceptance**
  - Invalid credentials return a clear error
  - Successful login redirects to `/dashboard`

### 11.2 Overview & notifications

#### Screen: Dashboard (`/dashboard`)

- **Permission**: role-specific (at minimum `ops_read` or tenant-level read)
- **Offers**
  - KPI cards: publish lead time, pipeline success rate, QoE p95, revenue mix (tenant-scoped)
  - Work queue summary: approvals pending, jobs failing
- **APIs**
  - `GET /api/insights/qoe-metrics`
  - `GET /api/insights/revenue-breakdown`
  - (planned) `GET /api/ops/kpis`

#### Screen: Notifications & Engagement Messaging (`/notifications`)

- **Permission**: `ops_read` (view campaigns), `ops_write` (create/edit)
- **Offers**
  - Lifecycle messaging: push, email, and SMS campaign management
  - Campaign scheduling (one-time, recurring, triggered by event)
  - Audience targeting: cohorts by subscription tier, churn-risk, content behavior
  - Notification templates: new content drops, subscription renewal reminders, win-back, gamification rewards
  - System notifications panel (job failures, approval requests, webhook delivery failures)
- **CRUD**
  - Campaign: create/read/update/delete; schedule and launch
  - Template: create/read/update/delete
  - System notification: read/dismiss
- **APIs**
  - (planned) `GET /api/notifications/campaigns`
  - (planned) `POST /api/notifications/campaigns`
  - (planned) `GET /api/notifications/templates`
  - (planned) `GET /api/notifications/system`
  - (planned) WS: `notification.created`

### 11.3 Content & catalog

#### Screen: Content Library (`/content`)

- **Permission**: `content_read`
- **CRUD**
  - Read list, filter, bulk actions (publish/archive/tag)
- **APIs**
  - `GET /api/content`
  - (planned) `POST /api/content` (create)
  - (planned) `POST /api/content/bulk/`*

#### Screen: Create Content (`/content/create`)

- **Permission**: `content_write`
- **Offers**
  - Wizard: type, metadata, initial availability, initial pipeline ingest
- **APIs**
  - (planned) `POST /api/content`
  - `POST /api/uploads/content/:contentId/source` (source upload)

#### Screen: Content Details (`/content/:id`)

- **Permission**: `content_read` (view), `content_write` (edit)
- **CRUD**
  - Update metadata, tags, publishing status, ad controls, visibility
- **APIs**
  - `GET /api/content/:id`
  - `PATCH /api/content/:id`
  - (planned) `GET /api/distribution/playback-decision/:contentId`

#### Screen: Episode Management (`/content/:id/episodes`)

- **Permission**: `content_read` (view), `content_write` (edit)
- **CRUD**
  - Season CRUD, Episode CRUD, reorder, schedule
- **APIs**
  - `GET /api/content/:id` (includes seasons/episodes)
  - (planned) `POST/PATCH /api/catalog/seasons/`*, `/api/catalog/episodes/`*

#### Screen: Processing Details (`/content/:id/processing`)

- **Permission**: `pipeline_read`
- **Offers**
  - Job graph view, logs, retry buttons (if `pipeline_write`)
- **APIs**
  - `GET /api/pipeline/jobs?contentId=...`
  - `POST /api/pipeline/content/:contentId/jobs`
  - WS: `/ws` event `pipeline.job`

#### Screen: Collections (`/collections`)

- **Permission**: `content_read` (view), `content_write` (edit)
- **APIs** (planned)
  - `GET/POST/PATCH /api/catalog/collections`

#### Screen: Rights & windows (`/catalog/rights`)

- **Permission**: `content_read` (view), `content_write` (edit)
- **APIs** (planned)
  - `GET/POST/PATCH /api/rights/windows`

#### Screen: Taxonomy (`/catalog/taxonomy`)

- **Permission**: `content_write`
- **APIs** (planned)
  - `GET/POST/PATCH /api/catalog/tags`

#### Screen: Localization matrix (`/catalog/localization`)

- **Permission**: `content_read`
- **APIs** (planned)
  - `GET /api/catalog/localization`

#### Screen: Bundles & offers (`/catalog/bundles`)

- **Permission**: `monetization_read`
- **APIs** (planned)
  - `GET/POST/PATCH /api/monetization/bundles`

#### Screen: Discovery — Search, Ranking & Recommendations (`/discovery`)

- **Permission**: `content_read` (view), `content_write` (publish ranking rules)
- **Offers**
  - Search ranking tuning: synonyms, stopwords, query boosting, autocomplete configuration
  - Search query log: top queries, success rate, zero-result queries
  - Recommendation strategy assignment per surface (home rails, detail page, search results)
  - Cold-start fallback configuration (genre/region/trending defaults)
- **CRUD**
  - Ranking rules: create/read/update/publish (versioned)
  - Synonyms/stopwords: create/read/update/delete
  - Recommendation strategy assignment: update per surface
- **APIs** (planned)
  - `GET/POST/PATCH /api/search/ranking-rules`
  - `GET/POST/PATCH /api/search/synonyms`
  - `GET /api/search/query-logs`
  - `GET/POST/PATCH /api/personalization/surfaces`

#### Screen: Creator Dashboard (`/creator-dashboard`)

- **Permission**: `ops_read` (platform view of creator roster), `content_write` (manage creator status/payouts)
- **Offers**
  - Creator roster: list of active creators with upload count, revenue, audience, and status
  - Creator program feature overview: upload tools, revenue visibility, audience analytics
  - Upload and processing status per creator
  - Revenue breakdown per creator: ad, subscription, TVOD earnings per title
  - Payout readiness flag (requires finance review for threshold crossing)
- **CRUD**
  - Creator profile: read/update status (activate/suspend/place in review)
  - Revenue records: read only (computed)
- **APIs** (planned)
  - `GET /api/creator/profiles`
  - `GET /api/creator/:id/revenue`
  - `PATCH /api/creator/:id/status`

### 11.4 Media pipeline

#### Screen: Ingest jobs (`/pipeline/ingest`)

- **Permission**: `pipeline_read`
- **APIs**
  - `GET /api/pipeline/jobs`

#### Screen: Transcode profiles (`/pipeline/transcode`)

- **Permission**: `pipeline_read` / `pipeline_write`
- **APIs** (planned)
  - `GET/POST/PATCH /api/pipeline/profiles`

#### Screen: QC queue (`/pipeline/qc`)

- **Permission**: `pipeline_read`
- **APIs** (planned)
  - `GET/POST /api/pipeline/qc`

#### Screen: Storage lifecycle (`/pipeline/storage`)

- **Permission**: `pipeline_read`
- **APIs** (planned)
  - `GET/POST/PATCH /api/storage/policies`

### 11.5 Distribution

#### Screen: DRM & keys (`/distribution/drm`)

- **Permission**: `distribution_read`
- **APIs**
  - `GET /api/distribution/drm`

#### Screen: Geo & VPN policy (`/distribution/geo`)

- **Permission**: `distribution_read` / `distribution_write`
- **APIs**
  - `GET /api/distribution/geo`
  - `POST /api/distribution/geo`

#### Screen: Live & EPG (`/distribution/live`)

- **Permission**: `distribution_read`
- **APIs**
  - `GET /api/distribution/live/channels`
  - `GET /api/distribution/live/epg`

#### Screen: Catch-up & DVR (`/distribution/catchup`)

- **Permission**: `distribution_read`
- **APIs**
  - `GET /api/distribution/catchup`

### 11.6 Monetization & ads

#### Screen: Ad configuration (`/ads`)

- **Permission**: `monetization_read`
- **APIs**
  - `GET /api/monetization/ads/scenarios`
  - `GET /api/monetization/ads/targeting-keys`
  - `GET /api/monetization/ads/genre-blacklist`

#### Screen: Subscriptions (`/subscriptions`)

- **Permission**: `monetization_read`
- **APIs**
  - `GET /api/monetization/plans`
  - `GET /api/monetization/entitlements`
  - `GET /api/monetization/payment-rails`

#### Screen: Coupons (`/monetization/coupons`)

- **Permission**: `monetization_read` / `monetization_write`
- **APIs**
  - `GET /api/monetization/coupons`
  - `POST /api/monetization/coupons`

#### Screen: Tax & invoicing (`/monetization/tax`)

- **Permission**: `monetization_read`
- **APIs**
  - `GET /api/monetization/tax-rails`

#### Screen: FAST channels (`/monetization/fast`)

- **Permission**: `monetization_read`
- **APIs**
  - `GET /api/monetization/fast`

#### Screen: SSAI (`/monetization/ssai`)

- **Permission**: `monetization_read`
- **APIs**
  - `GET /api/monetization/ssai`

### 11.7 Insights

#### Screen: QoE (`/insights/qoe`)

- **Permission**: `ops_read`
- **APIs**
  - `GET /api/insights/qoe-metrics`
  - `POST /api/insights/qoe-events` (ingest)

#### Screen: Revenue (`/insights/revenue`)

- **Permission**: `ops_read`
- **APIs**
  - `GET /api/insights/revenue-breakdown`
  - `POST /api/insights/revenue-events` (ingest)

### 11.8 Operations

#### Screen: Moderation queue (`/moderation`)

- **Permission**: `moderation_write`
- **Offers**
  - UGC moderation queue: list of pending items with SLA timer, automated scan results (frame safety, profanity, copyright signal), content preview
  - Case view: scan evidence, model confidence scores, human decision (approve / reject / escalate), reason annotation, sanction options
  - Filters: by status (pending, in review, escalated), content type, creator, scan flag type
  - Escalated queue: items passed to senior moderator or legal review
- **CRUD**
  - Moderation decision: approve/reject/escalate per item; bulk approve for low-risk batches
  - Sanction: apply warning, content removal, creator suspension (with audit record)
- **APIs**
  - (planned) `GET /api/moderation/queue`
  - (planned) `POST /api/moderation/cases/:id/decision`
  - (planned) `POST /api/moderation/cases/:id/escalate`

#### Screen: User Management (`/users`)

- **Permission**: `ops_write` (tenant admin or platform admin)
- **Offers**
  - Staff user list: name, email, role, last active, status (Active / Invited / Suspended)
  - Invite user workflow: send invite by email, assign initial role
  - Role permission summary table (Admin → full CMS; Editor → create/publish; Reviewer → moderation/approvals)
  - SSO/Firebase claims sync action for enterprise deployments
- **CRUD**
  - User: create (invite)/read/update (role, status)/deactivate
  - Bulk: deactivate or reassign role for selected users
- **APIs**
  - (planned) `GET /api/iam/users`
  - (planned) `POST /api/iam/users/invite`
  - (planned) `PATCH /api/iam/users/:id`
  - (planned) `DELETE /api/iam/users/:id`

#### Screen: RBAC (`/operations/rbac`)

- **Permission**: `ops_write` (tenant admin)
- **APIs** (planned)
  - `GET/POST/PATCH /api/iam/roles`
  - `GET/POST/PATCH /api/iam/users`

#### Screen: Audit log (`/operations/audit`)

- **Permission**: `ops_read`
- **APIs**
  - `GET /api/audit`

### 11.9 Compliance

#### Screen: Privacy & consent (`/compliance/privacy`)

- **Permission**: `ops_read`
- **APIs** (planned)
  - `GET/POST/PATCH /api/compliance/privacy`

#### Screen: Regional compliance (`/compliance/regional`)

- **Permission**: `ops_read`
- **APIs** (planned)
  - `GET/POST/PATCH /api/compliance/regional`

### 11.10 Platform (tenant-scoped)

#### Screen: White-label (`/white-label`)

- **Permission**: `platform_admin` (tenant-scoped)
- **APIs** (planned)
  - `GET/POST/PATCH /api/platform/branding`

#### Screen: Tenants (`/platform/tenants`)

- **Permission**: platform scope (SuperAdmin) OR tenant admin viewing allowed tenants list in reseller mode
- **APIs** (planned)
  - `GET /api/platform/tenants`

#### Screen: Feature flags (`/platform/flags`)

- **Permission**: `platform_admin`
- **APIs** (planned)
  - `GET/POST/PATCH /api/platform/flags`

#### Screen: Webhooks (`/platform/webhooks`)

- **Permission**: `platform_admin`
- **APIs**
  - `GET /api/platform/webhooks`
  - `POST /api/platform/webhooks`
  - `POST /api/platform/webhooks/test`
  - `GET /api/platform/webhook-deliveries`

#### Screen: Integrations hub (`/platform/integrations`)

- **Permission**: `platform_admin`
- **APIs**
  - `GET /api/platform/integrations`

### 11.11 AI & automation

#### Screen: AI content ops (`/ai/ops`)

- **Permission**: `ops_read` (or dedicated AI permission in future)
- **Offers**
  - job queue for AI enrichment and compliance automation
- **APIs** (planned)
  - `GET/POST /api/ai/jobs`

### 11.12 Personalization

#### Screen: Recommendation rules (`/personalization/rules`)

- **Permission**: `personalization_write` (create/edit), `content_read` (view)
- **Offers**
  - Strategy list: name, strategy type (behavioral / editorial boost / cold-start), assigned cohort, status (Live / Draft)
  - Surface assignment: map a strategy to home rails, detail carousel, or search results
  - Experiment creation: A/B split between strategies with cohort assignment
  - Experiment results panel: lift in click-through, start rate, completion
- **CRUD**
  - Strategy: create/read/update/delete; assign to surfaces
  - Experiment: create/read/start/stop; results read only
- **APIs** (planned)
  - `GET/POST/PATCH /api/personalization/strategies`
  - `GET/POST/PATCH /api/personalization/experiments`
  - `GET /api/personalization/surfaces`

#### Screen: Viewer profiles & locks (`/personalization/profiles`)

- **Permission**: `monetization_read` (view), `monetization_write` (create/edit)
- **Offers**
  - Profile template list: name, ratings lock, download permission, concurrency limit, status
  - Template detail: configure parental rating cap, offline download toggle, concurrent stream cap
  - Billing tier attachment: link template to subscription plan for enforcement at playback
  - Sync with billing tiers action
- **CRUD**
  - Viewer profile template: create/read/update/delete
  - Plan attachment: update per template
- **APIs** (planned)
  - `GET/POST/PATCH /api/personalization/viewer-profiles`
  - `PATCH /api/personalization/viewer-profiles/:id/plan-attachment`

### 11.13 Engagement & gamification

#### Screen: Gamification center (`/gamification`)

- **Permission**: `platform_admin` (tenant-scoped) to configure; `ops_read` to view ledger and leaderboard
- **Offers**
  - KPI overview: rewarded watch time, active challenges, monthly redemptions, tenant coverage count
  - Points economy editor: base earning rate (points per minute), subscriber multiplier, event bonuses
  - Badge builder: badge name, trigger rule, points reward
  - Challenge management: launch time-limited challenges with reward payout and cohort targeting
  - Reward catalog: redemption item name, point cost, reward type (TVOD credit, subscription perk, cosmetic)
  - Leaderboard view: top users by points in current cycle
  - User points ledger view (read)
- **CRUD**
  - Points rules: create/read/update/delete
  - Badges: create/read/update/delete
  - Challenges: create/read/launch/end
  - Rewards: create/read/update/disable
  - Leaderboard: read (computed); reset cycle (admin action)
- **APIs** (planned)
  - `GET/POST/PATCH /api/engagement/points-rules`
  - `GET/POST/PATCH /api/engagement/badges`
  - `GET/POST/PATCH /api/engagement/challenges`
  - `GET/POST/PATCH /api/engagement/rewards`
  - `GET /api/engagement/leaderboard`
  - `GET /api/engagement/user-ledger`

### 11.14 Short-form studio

#### Screen: Short-Form Studio (`/short-form`)

- **Permission**: `content_read` (view), `content_write` (create/edit series and episodes)
- **Offers**
  - KPI bar: vertical titles, episodes this week, autoplay completion rate, offline-enabled shows
  - Drama release board: per-series status (Live / Scheduled / Review), format, cadence, episode count
  - Series creation wizard: vertical format, episode cadence, autoplay next-episode config, speed controls, offline flag
  - Thumb-safe artwork upload with aspect ratio enforcement (vertical: 9:16)
  - UGC creator lane: short-form uploads from creators entering moderation workflow
- **CRUD**
  - Short-form series: create/read/update/archive (inherits standard content CRUD)
  - Episode cadence: create/read/update per series
  - Autoplay config: update per series
- **APIs** (planned)
  - `GET/POST/PATCH /api/content?format=short_form`
  - `GET/POST/PATCH /api/content/:id/cadence`
  - `GET/POST/PATCH /api/content/:id/autoplay`

### 11.15 Analytics & reporting

#### Screen: Analytics & Reporting (`/analytics`)

- **Permission**: `ops_read`
- **Offers**
  - Top-line KPIs: MAU, average watch time, completion rate, total revenue (SVOD + AVOD + TVOD)
  - Content performance table: title, views, completion %, revenue contribution
  - Audience segmentation panel: cohort share and behavioral notes (premium binge, AVOD casual, short-form daily, live event traffic)
  - Scheduled report builder: choose metrics, frequency, delivery channel (email or webhook), output format (CSV / JSON)
- **CRUD**
  - Scheduled report: create/read/update/delete
  - Dashboard: read only (backend-driven; no hardcoded values)
- **APIs** (planned)
  - `GET /api/analytics/kpis`
  - `GET /api/analytics/content-performance`
  - `GET /api/analytics/audience-segments`
  - `GET/POST/PATCH /api/analytics/scheduled-reports`

### 11.16 India regulatory compliance

#### Screen: India Compliance Dashboard (`/compliance/india`)

- **Permission**: `ops_read`
- **Offers**
  - Compliance posture overview: titles missing classification, open GRO cases by SLA status (green/amber/breached), compliance officer roster completeness
  - Monthly report generator: aggregated complaint counts, resolution rates, SLA adherence export (CSV/PDF)
  - Quick links to GRO case management and officer roster
- **APIs** (planned)
  - `GET /api/compliance/india/dashboard`
  - `POST /api/compliance/india/reports/generate`

#### Screen: GRO Case Management (`/compliance/india/gro`)

- **Permission**: `ops_write` (TenantAdmin)
- **Offers**
  - Case list: complainant, content, date received, level (L1/L2/L3), status, SLA countdown
  - Case detail: complaint text, content reference, action log, acknowledgement timestamp, escalation history
  - Acknowledge action (marks 24h SLA met), Resolve action, Escalate to Level 2, Record IDC reference (Level 3)
  - SLA breach alerts surfaced inline
- **CRUD**
  - Case: create/read/update status/escalate/close
- **APIs** (planned)
  - `GET/POST /api/compliance/india/gro/cases`
  - `PATCH /api/compliance/india/gro/cases/:id`

#### Screen: Compliance Officer Roster (`/compliance/india/officers`)

- **Permission**: `ops_write` (TenantAdmin)
- **Offers**
  - Three required officer slots: Chief Compliance Officer, Nodal Contact Person (law enforcement), Resident Grievance Officer
  - Each record: name, email, phone, India residency flag (GRO), designation date
  - Roster completeness indicator (all three slots filled = compliant)
- **CRUD**
  - Officer: create/read/update/delete per role
- **APIs** (planned)
  - `GET/POST/PATCH /api/compliance/india/officers`

### 11.17 Accessibility & subtitle management

#### Screen: Accessibility Hub (`/accessibility`)

- **Permission**: `ops_read` (view), `pipeline_write` (upload tracks)
- **Offers**
  - Compliance posture: % of published titles with CC / AD / ISL by content type; policy deadline countdown (MIB Feb 2026 + 36 months)
  - Coverage gap table: title, locale, CC status, AD status, ISL status, QA score
  - Bulk upload interface for caption ZIPs (SRT/VTT per locale)
  - Access to automated QA result per track (sync score, spelling pass, occlusion risk flag)
  - Policy configuration: which tier is required (CC only / CC+AD / CC+ISL) and by what date, scoped by content type
- **CRUD**
  - Caption track: upload/read/delete per title per locale
  - AD track: attach/read/remove per title
  - ISL video: attach/read/remove per title
  - Accessibility policy: create/read/update per tenant
- **APIs** (planned)
  - `GET /api/accessibility/coverage`
  - `POST /api/accessibility/captions/:contentId`
  - `GET /api/accessibility/captions/:contentId`
  - `POST /api/accessibility/audio-descriptions/:contentId`
  - `GET/POST/PATCH /api/accessibility/policies`

### 11.18 Content release calendar & lifecycle

#### Screen: Release Calendar (`/catalog/calendar`)

- **Permission**: `content_read` (view), `content_write` (create/edit events)
- **Offers**
  - Month / week / day toggle with all scheduled events: publish, expire, window transition, EPG slot, partner feed push
  - Colour-coded event types; region filter to narrow view
  - Conflict detection: overlapping events for the same title+region highlighted in red
  - Expiry forecast sidebar: titles expiring in next 30/60/90 days with re-license prompt button
  - Drag-and-drop rescheduling (requires `content_write`)
  - Dark-launch event creation: publish to partner channels before public window opens
- **CRUD**
  - Calendar event: create/read/update/delete
  - Dark-launch event: create/read/cancel
- **APIs** (planned)
  - `GET /api/catalog/calendar?from=&to=&region=`
  - `POST/PATCH/DELETE /api/catalog/calendar/events`

#### Screen: Lifecycle Rules (`/catalog/lifecycle`)

- **Permission**: `content_write`
- **Offers**
  - Windowing chain builder: define ordered release tiers (TVOD → SVOD → AVOD → Free) with offset days and regional scope per step
  - Auto-archive policy: configure storage tier target and trigger condition (rights expiry / manual)
  - Chain library: reusable chains attached to content types or individual titles
- **CRUD**
  - Windowing chain: create/read/update/delete; attach/detach to content
  - Auto-archive policy: create/read/update per tenant
- **APIs** (planned)
  - `GET/POST/PATCH /api/catalog/windowing-chains`
  - `GET/POST/PATCH /api/catalog/lifecycle-policies`

### 11.19 Partner & syndication hub

#### Screen: Partners List (`/platform/partners`)

- **Permission**: `platform_admin` (tenant-scoped)
- **Offers**
  - Partner roster: name, region, agreement status, feed last-pushed timestamp, active content count
  - Create partner wizard: profile, API credentials, regional scope, agreement upload
  - Agreement status alerts: expiring in 30/60 days highlighted
- **CRUD**
  - Partner: create/read/deactivate
- **APIs** (planned)
  - `GET/POST /api/platform/partners`

#### Screen: Partner Details & Feed Builder

- **Permission**: `platform_admin`
- **Offers**
  - Tabs: Profile, Content Feed, Agreement, Delivery Log, Revenue Config
  - Content feed builder: format selector (RSS/JSON/XML), field mapping editor, per-partner metadata transform preview
  - Test-push action: push a sample payload to the partner endpoint and display acknowledgement
  - Revenue share config: percentage or fixed fee by content type; export-ready
  - Delivery log: per-title delivery record with status, timestamp, payload hash, partner ACK
- **CRUD**
  - Feed: create/read/update/delete; test
  - Agreement: create/read/update/archive
  - Revenue share: create/read/update
- **APIs** (planned)
  - `GET/POST/PATCH /api/platform/partners/:id/feed`
  - `POST /api/platform/partners/:id/feed/test`
  - `GET/POST/PATCH /api/platform/partners/:id/agreement`
  - `GET /api/platform/partners/:id/delivery-log`

### 11.20 Multi-CDN & delivery intelligence

#### Screen: Multi-CDN Configuration (`/distribution/cdn`)

- **Permission**: `distribution_write`
- **Offers**
  - CDN provider list: name, regions, protocols supported, cost tier, status (active/standby/inactive)
  - Add provider wizard: credentials, PoP regions, supported protocols (HLS/DASH/CMAF/LL-HLS), DRM license endpoints
  - Routing rules table: conditions (geo, device, content type, user tier, time-of-day) → target CDN, priority order, drag-to-reorder
  - Failover policy editor: trigger threshold (error rate % over detection window seconds), standby CDN assignment
  - Per-title CDN override: search title and pin to a specific provider
- **CRUD**
  - CDN provider: create/read/update/deactivate
  - Routing rule: create/read/update/delete; reorder
  - Failover policy: create/read/update
  - Per-title override: set/clear (approval required if approval gate is enabled)
- **APIs** (planned)
  - `GET/POST/PATCH /api/distribution/cdn/providers`
  - `GET/POST/PATCH /api/distribution/cdn/routing-rules`
  - `GET/POST/PATCH /api/distribution/cdn/failover-policy`
  - `POST /api/distribution/cdn/overrides/:contentId`

#### Screen: Delivery Health Dashboard (`/distribution/cdn/health`)

- **Permission**: `distribution_read`
- **Offers**
  - Per-CDN real-time KPIs: cache hit ratio, origin hit rate, error rate, p95 latency, egress volume
  - Failover event log: timestamp, triggering CDN, standby CDN activated, recovery time
  - Cost estimation panel: current-month egress by provider vs. budget
  - 24h trend charts per provider
- **APIs** (planned)
  - `GET /api/distribution/cdn/health`
  - `GET /api/distribution/cdn/failover-log`
  - `GET /api/distribution/cdn/cost-estimate`

### 11.21 Live event operations

#### Screen: Live Events List (`/distribution/live-events`)

- **Permission**: `distribution_read`
- **Offers**
  - Event roster: name, scheduled start, current state (Planned/Pre-Show/Live/Post-Show/Archived/Cancelled), output count, assigned CDN
  - Create event button → wizard (metadata, output targets, CDN override, checklist template)
  - Status badges with colour coding; Live events pulse indicator
- **CRUD**
  - Live event: create/read/delete (only Planned state)
- **APIs** (planned)
  - `GET/POST /api/distribution/live-events`

#### Screen: Live Event Detail / Ops Console

- **Permission**: `distribution_write` for state transitions; `ops_read` for monitoring; `moderation_write` for chat
- **Offers**
  - **Pre-Show tab**: pre-event checklist (items with owner, completion checkbox, required flag); `Go Live` button locked until all required items are checked; partner notification status
  - **Live Ops tab** (active only during Live state): real-time concurrent viewer chart (10s refresh), CDN health per output, error rate, per-output status; incident log entry form; live chat moderation queue (if feature-flag enabled)
  - **Post-Show tab**: VOD conversion trigger/status; stream recording asset link; post-event metrics summary; incident log read-only
  - State transition actions: Start Pre-Show → Go Live → End Event → Archive
- **CRUD**
  - Checklist item: update completion per item
  - State transition: trigger with confirmation dialog
  - Incident log entry: create (append-only during Live)
  - VOD conversion: trigger/monitor
- **APIs** (planned)
  - `GET/PATCH /api/distribution/live-events/:id`
  - `POST /api/distribution/live-events/:id/transitions`
  - `GET /api/distribution/live-events/:id/metrics`
  - `POST /api/distribution/live-events/:id/incidents`
  - `POST /api/distribution/live-events/:id/vod-conversion`

---

