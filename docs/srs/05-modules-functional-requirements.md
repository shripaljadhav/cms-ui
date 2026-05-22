[← SRS index](README.md)

## 5) Modules and functional requirements (FR)

### 5.0 Module documentation template (applies to every module)

For each module below, we define:

- **Screens/navigation**: what the UI exposes
- **Core capabilities**: what the module offers
- **CRUD**: create/read/update/delete operations (including bulk)
- **Workflows/state machines**: how it behaves across time and approvals
- **Permissions**: required permissions + ABAC constraints
- **Key data objects**: entities and relationships
- **Key APIs**: endpoint groups (detailed API catalog is tracked separately but must be derived from these requirements)
- **Acceptance criteria**: testable definition of “done”

### 5.1 Tenant & platform administration

**FR-TEN-01**: Create/update/disable tenants; configure domains/branding.
**FR-TEN-02**: Tenant quotas: assets, processing minutes, event volume, regions.
**FR-TEN-03**: Tenant environment variables + secrets management (encrypted).

**Screens/navigation**

- Platform: Tenants list, Tenant details, Tenant quotas, Tenant branding/domains, Tenant secrets

**CRUD**

- Create tenant (wizard)
- Read tenant (list/filter by status/region)
- Update tenant (plan, regions, quotas, branding)
- Disable tenant (immediate access revocation)
- Bulk: quota updates by plan template

**Permissions**

- Platform-only: `platform_admin` + platform scope

**Key data objects**

- Tenant, TenantQuota, TenantDomain, TenantSecret (encrypted)

**Acceptance**

- Tenant isolation test suite passes (cross-tenant data access forbidden).
- Tenant can be disabled and access is immediately blocked.

---

### 5.2 Identity, RBAC/ABAC, and audit

**FR-IAM-01**: Local auth for dev; OIDC/SSO for enterprise.
**FR-IAM-02**: Role and permission management per tenant.
**FR-AUD-01**: Every mutation produces an audit event with actor, tenant, action, target, metadata, request id.
**FR-AUD-02**: Audit export (CSV/JSON) with filters and retention windows.
**FR-AUD-03**: Sensitive-change approvals: geo/drm/ads/tax/feature flags require approval workflow.

**Screens/navigation**

- Tenant: Users, Roles/RBAC, Audit log, Approval queue
- Platform: Global audit exports, SSO templates, SCIM configs

**CRUD**

- Users: create/invite, read, update (status/role), deactivate
- Roles: create, read, update permissions, delete (with constraints)
- Approvals: create change request, approve/reject, audit export
- Audit: read/filter/export, retention policy configuration

**Workflows**

```mermaid
stateDiagram-v2
  [*] --> Requested
  Requested --> Approved: approve
  Requested --> Rejected: reject
  Approved --> Applied: applyChange
  Approved --> Expired: timeout
```



**Permissions**

- TenantAdmin: all IAM within tenant
- SuperAdmin: platform IAM/SSO templates

**Acceptance**

- Any non-GET endpoint is audited.
- “Four-eyes” approval blocks sensitive config changes until approved.

---

### 5.3 Content & catalog (VOD)

**FR-CAT-01**: Content CRUD: create title, update metadata, archive, publish.
**FR-CAT-02**: Series hierarchy: seasons/episodes with ordering and scheduling.
**FR-CAT-03**: Rights & windows: region/date availability and holdbacks.
**FR-CAT-04**: Localization: per-locale metadata, subtitle/audio coverage tracking.
**FR-CAT-05**: Collections/rails: curated sets, discovery surfaces.
**FR-CAT-06**: Validation rules: required fields by content type; policy blocks publishing if violated.
**FR-CAT-07**: Search: faceted search (type, status, region, tags, rights, language) + saved views.

**Screens/navigation**

- Content Library (table + faceted filters + saved views)
- Create Content (wizard)
- Content Details (metadata, artwork, availability, monetization mapping)
- Episode Management (seasons/episodes, ordering, scheduling)
- Collections (curation)
- Discovery (search rules, placements)
- Rights & windows
- Taxonomy & tags
- Localization matrix
- Bundles & offers mapping

**CRUD**

- Title: create/read/update/archive/publish (bulk supported)
- Season: create/read/update/delete (only if no published episodes, else archive)
- Episode: create/read/update/delete (constraints by publish state)
- Collections: create/read/update/delete; add/remove titles (bulk)
- Rights windows: create/read/update/delete; attach to titles (bulk)
- Localization: add locale variants; import/export translations

**Permissions**

- `content_read` required to access library/details
- `content_write` required for create/update/publish/archive/bulk ops
- ABAC: region/country constraints for content slices (optional enterprise policy)

**Key data objects**

- Title(Content), Season, Episode, Tag, Collection, RightsWindow, LocaleVariant, ArtworkAsset

**Workflow**

```mermaid
stateDiagram-v2
  [*] --> Draft
  Draft --> InReview: submitForReview
  InReview --> Approved: approve
  InReview --> Draft: requestChanges
  Approved --> Publishing: publish
  Publishing --> Published: pipelineReady
  Published --> Archived: archive
```



**Acceptance**

- Publishing is blocked unless pipeline outputs and rights validations pass.
- Bulk operations (publish/archive/tags) operate with idempotency and audit.

---

### 5.4 Creator/UGC & moderation

**FR-UGC-01**: Creator upload portal (tenant-scoped) and asset creation.
**FR-MOD-01**: Moderation queues with escalation and policy checks.
**FR-MOD-02**: Automated scans (frame safety, profanity, copyright signals) with human overrides.

**Screens/navigation**

- Creator dashboard (uploads, status)
- Moderation queue (filters, SLA timers)
- Moderation case view (evidence, model results, decisions)

**CRUD**

- UGC upload: create ingest session, upload, create asset
- Moderation: approve/reject/escalate, annotate reasons, apply sanctions

**Workflows**

```mermaid
stateDiagram-v2
  [*] --> PendingScan
  PendingScan --> InQueue: scanComplete
  InQueue --> Approved: approve
  InQueue --> Rejected: reject
  InQueue --> Escalated: escalate
```



**Acceptance**

- Every moderation action is audited and reversible by policy where allowed.

---

### 5.5 Media pipeline (ingest → transcode → package → QC)

**FR-PIPE-01**: Resumable uploads + checksum validation to object storage.
**FR-PIPE-02**: Orchestrated jobs with deterministic steps and retries.
**FR-PIPE-03**: Profiles: encode ladders, packaging targets, subtitle pipelines.
**FR-PIPE-04**: QC policies gate publish eligibility.
**FR-PIPE-05**: Real-time progress updates to UI.

**Screens/navigation**

- Ingest jobs (list, statuses, retry/cancel)
- Transcode profiles (CRUD)
- QC queue (policy checks, overrides)
- Storage & lifecycle (tiers, retention)
- Processing details (job graph + logs)

**CRUD**

- Job: create/read/retry/cancel; bulk retry by failure reason
- Profiles: create/read/update/delete (versioned)
- QC policy: create/read/update; overrides require approvals

**Permissions**

- `pipeline_read` for viewing jobs/profiles
- `pipeline_write` for create/retry/cancel/profile changes

**Workflow**

```mermaid
flowchart TD
  Ingest --> Validate
  Validate --> Transcode
  Transcode --> Package
  Package --> QC
  QC -->|pass| ReadyToPublish
  QC -->|fail| ActionRequired
```



**Acceptance**

- Re-running pipeline step is idempotent (no duplicated outputs).
- Operators can retry failed jobs with full lineage + root-cause info.

---

### 5.6 Distribution: DRM, geo/VPN policies, playback authorization

**FR-DIST-01**: DRM policies and provider abstraction.
**FR-DIST-02**: Geo/VPN rules, travel/portability policies.
**FR-DIST-03**: Playback decision API returns allow/deny + applied rules + remediation hints.
**FR-DIST-04**: Key rotation scheduling and audit.

**Screens/navigation**

- DRM policies (systems, device classes, key rotation schedule)
- Geo/VPN policy (rules, travel, portability)
- Live & EPG (channels)
- Catchup/DVR (regional policies)

**CRUD**

- DRM policy: create/read/update/delete; rotate keys (workflow)
- Geo rules: create/read/update/delete; test evaluator
- Playback policies: create/read/update; per-surface

**Acceptance**

- “Why denied” is always available and auditable.

---

### 5.7 Live/EPG, catchup/DVR, FAST operations

**FR-LIVE-01**: Manage live channels (linear and FAST).
**FR-LIVE-02**: EPG ingest (XMLTV) + program management.
**FR-LIVE-03**: Catchup windows and DVR policies per region.
**FR-FAST-01**: FAST scheduling tools: loop templates, ad break patterns, slates.

**Screens/navigation**

- Channels list + create/edit
- EPG programs view (by channel/time range)
- FAST scheduling editor (loop templates)
- Catchup/DVR policy editor

**CRUD**

- Channel: create/read/update/delete (constraints if active distribution)
- EPG: ingest/create/update programs; override conflicts
- Catchup: create/read/update/delete policies per region

**Acceptance**

- EPG ingestion is idempotent and supports corrections.
- Policy changes require approvals (enterprise mode).

---

### 5.8 Monetization: plans, entitlements, coupons, tax/invoicing, SSAI config

**FR-MON-01**: Product catalog: SVOD/TVOD/AVOD/hybrid.
**FR-MON-02**: Entitlement rules: concurrency, downloads, region constraints.
**FR-MON-03**: Coupons/promotions with redemption caps and expiry.
**FR-MON-04**: India tax requirements: GST settings, invoice exports, reconciliation hooks.
**FR-ADS-01**: SSAI policy: break rules per surface; measurement configuration.

**Screens/navigation**

- Subscriptions & entitlements
- Coupons & promotions
- Tax & invoicing
- FAST channels (monetization angle)
- SSAI config
- Ad configuration (targeting keys, scenarios, blacklists)

**CRUD**

- Plans: create/read/update/archive; versioned plan changes
- Entitlements: create/read/update; attach to plans/regions
- Coupons: create/read/update/disable; redemption caps; audit
- Tax rails: create/read/update; invoice export config
- SSAI configs: create/read/update per surface; test VAST endpoint
- Ad scenarios/keys/blacklists: create/read/update/delete

**Acceptance**

- Every entitlement decision is explainable and exportable for support disputes.

---

### 5.9 Insights: QoE + revenue intelligence

**FR-INS-01**: QoE ingestion pipeline; compute startup p95, rebuffer, error rate.
**FR-INS-02**: Revenue event ingestion + stream breakdown.
**FR-INS-03**: Drill-down: by device, country, app version, content id.
**FR-INS-04**: Alerts: anomaly detection + threshold policies.

**Screens/navigation**

- QoE analytics (KPIs + drill-down)
- Revenue intelligence (stream breakdown + trends + exports)

**CRUD**

- Alerts: create/read/update/delete alert rules (tenant-scoped)
- Reports: schedule exports (email/webhook)

**Acceptance**

- Dashboards are fully backend-driven; data freshness SLA is defined per tenant.

---

### 5.10 Platform: webhooks & integrations hub

**FR-WH-01**: Register endpoints; configure events; store secrets encrypted.
**FR-WH-02**: Signed delivery + retries + replay.
**FR-WH-03**: Delivery observability: status, latency, error reasons, attempts.
**FR-INT-01**: Integration catalog and connector framework (adapters).

**Screens/navigation**

- Webhooks endpoints
- Delivery dashboard (status, retries, replay)
- Integrations hub (connections)
- Feature flags (tenant-scoped)
- White-label & branding

**CRUD**

- Webhook endpoint: create/read/update/disable/delete
- Webhook delivery: read/replay/cancel
- Integration connection: create/read/update/pause/resume

**Acceptance**

- Webhook deliveries are traceable end-to-end and replayable.

---

### 5.11 Personalization: recommendations & viewer profiles

**FR-PERS-01**: Recommendation strategy engine — editorial boosts, collaborative filtering, and cold-start fallback configurable per tenant.
**FR-PERS-02**: A/B experiment framework for recommendation mixes per surface (home rail, detail page carousel, search results).
**FR-PERS-03**: Viewer profile templates: household sub-profiles, parental/ratings locks, download rights, concurrent stream limits.
**FR-PERS-04**: Profile templates attach to entitlement plans and are enforceable at the playback decision layer.

**Screens/navigation**

- Recommendation rules (`/personalization/rules`)
- Viewer profiles & locks (`/personalization/profiles`)

**CRUD**

- Recommendation strategy: create/read/update/delete; assign to surfaces (home, search, detail)
- Experiment: create/read/start/stop; view A/B result summary
- Viewer profile template: create/read/update/delete; attach to plan/region

**Permissions**

- `content_write` or dedicated `personalization_write` for strategy and experiment management
- `monetization_read` for viewing profile templates; `monetization_write` to create/update

**Key data objects**

- RecommendationStrategy, Experiment, ExperimentCohort, ViewerProfileTemplate

**Acceptance**

- Recommendation strategy changes are versioned and audited.
- Viewer profile template changes do not break existing active entitlements; deprecation requires migration path.

---

### 5.12 Engagement & gamification

**FR-ENG-01**: Points economy configuration: base earning rate, subscriber multipliers, event-driven bonuses.
**FR-ENG-02**: Badge and achievement definitions with trigger rules (watch minutes, completion streaks, titles completed).
**FR-ENG-03**: Leaderboard management: tenant-scoped, time-bounded, cohort-filtered.
**FR-ENG-04**: Challenge management: create time-limited challenges with reward payouts.
**FR-ENG-05**: Reward redemption catalog: TVOD credits, subscription perks, status cosmetics.
**FR-ENG-06**: Gamification is a feature-flag-controlled add-on; disabled tenants see no gamification UI or APIs.

**Screens/navigation**

- Gamification Center (`/gamification`)

**CRUD**

- Points rules: create/read/update/delete earning events
- Badges: create/read/update/delete with trigger rule
- Challenges: create/read/launch/end; results export
- Rewards: create/read/update/disable; cost and eligibility settings
- Leaderboard: read only (computed); reset/archive per cycle

**Permissions**

- `platform_admin` (tenant-scoped) to configure gamification system
- `ops_read` to view leaderboards and user ledger

**Key data objects**

- PointsRule, Badge, Challenge, Reward, UserPointsLedger, Leaderboard

**Acceptance**

- Gamification system must not affect playback or entitlement resolution paths.
- Reward redemptions are idempotent and audited.
- Feature flag disables all gamification APIs and UI without data loss.

---

### 5.13 Short-form & drama studio

**FR-SF-01**: Short-form series management: vertical format, episode cadence, autoplay journey configuration.
**FR-SF-02**: Mobile-first artwork and metadata (thumb-safe framing, aspect ratio enforcement for vertical).
**FR-SF-03**: Episode release board: track planned/live/scheduled episodes per series, cadence settings.
**FR-SF-04**: Speed controls and offline-enable flags per series.
**FR-SF-05**: UGC creator lane integration: short-form uploads enter UGC moderation and surface on the short-form feed.

**Screens/navigation**

- Short-Form Studio (`/short-form`)

**CRUD**

- Short-form series: create/read/update/archive (inherits from content CRUD with format constraints)
- Episode cadence settings: create/read/update per series
- Autoplay journey: configure next-episode settings, series end behavior
- Release board: read status, update schedule

**Permissions**

- `content_write` for series/episode management
- `pipeline_read` for processing status
- `moderation_read` for UGC creator lane items

**Key data objects**

- ShortFormSeries (extends Title), EpisodeCadence, AutoplayConfig

**Acceptance**

- Vertical artwork upload enforces correct aspect ratio at upload time.
- Short-form series appear in the standard content library with type filter.
- Autoplay config changes take effect without republishing the series.

---

### 5.14 Analytics & reporting

**FR-ANA-01**: Cross-platform behavioral analytics: MAU, average watch time, completion rate, return frequency.
**FR-ANA-02**: Content performance table: views, completion %, and revenue contribution per title.
**FR-ANA-03**: Audience segmentation view: cohorts by behavior (premium binge, AVOD casual, short-form daily, live event).
**FR-ANA-04**: Monetization outcome breakdown: SVOD + AVOD + TVOD revenue streams in a single view.
**FR-ANA-05**: Scheduled report export: tenant-configurable delivery to email or webhook.
**FR-ANA-06**: Analytics are read-only for all roles; exports are tenant-scoped.

**Screens/navigation**

- Analytics & Reporting (`/analytics`)

**CRUD**

- Reports: create/read/update/delete scheduled report jobs (delivery channel, frequency, format)
- Dashboard: read only (backend-driven, no hardcoded datasets)

**Permissions**

- `ops_read` for analytics dashboard
- `ops_write` or `analytics_export` to create/manage scheduled reports

**Key data objects**

- AnalyticsSnapshot, ContentPerformanceRecord, AudienceSegment, ScheduledReport

**Acceptance**

- All dashboard data is backend-driven; no frontend hardcoded values.
- Report exports are scoped to the requesting tenant and include audit metadata.
- Data freshness SLA matches tenant tier (same as QoE per NFR-INS-01).

---

### 5.15 India regulatory compliance (IT Rules 2021)

**FR-IND-01**: Content self-classification enforcement: every title must carry one of the five MIB-mandated age tiers before it can be published.  
**FR-IND-02**: Classification tiers: U, U/A 7+, U/A 13+, U/A 16+, A. System must block publish if tier is absent.  
**FR-IND-03**: Parental lock enforcement: titles rated U/A 13+ or higher must enforce parental lock at playback decision layer.  
**FR-IND-04**: Age verification gate: A-rated content must pass a tenant-configured age-verification mechanism before playback is granted.  
**FR-IND-05**: Grievance Redressal Officer (GRO) management: complaint intake, 24-hour acknowledgement SLA, 15-day resolution SLA, escalation to Level 2 (IAMAI/IBDF) and Level 3 (MIB Inter-Departmental Committee).  
**FR-IND-06**: Three-tier grievance tracking: Level 1 (platform GRO), Level 2 (self-regulatory body), Level 3 (government IDC). Each level has its own status, deadline, and audit trail.  
**FR-IND-07**: Code of Ethics compliance checklist: per-title checklist covering national sovereignty, religious/cultural sensitivity, gender portrayal, and prohibited content flags. Blocks publishing if checklist is incomplete.  
**FR-IND-08**: Compliance officer roster: maintain records of Chief Compliance Officer, Nodal Contact Person (law enforcement liaison), and Resident Grievance Officer per tenant. Contacts must be India-resident for the GRO role.  
**FR-IND-09**: Monthly compliance report export: aggregated complaint counts, resolution rates, SLA adherence, and content action log for MIB reporting.

**Screens/navigation**

- India compliance dashboard (`/compliance/india`)
- GRO case management (`/compliance/india/gro`)
- Content classification enforcement (embedded in content publish workflow)
- Compliance officer roster (`/compliance/india/officers`)

**CRUD**

- GRO case: create (from public or internal source)/read/update status/close/escalate
- Classification: read/update per content title; bulk assign by type
- Compliance officer: create/read/update/delete per role type
- Compliance report: generate/export (CSV/PDF)

**Workflow**

```mermaid
stateDiagram-v2
  [*] --> Submitted
  Submitted --> Acknowledged: within 24h
  Acknowledged --> Resolved: within 15 days
  Acknowledged --> EscalatedL2: SLA breach or complainant appeal
  EscalatedL2 --> EscalatedL3: self-regulatory body escalation
  EscalatedL3 --> Closed: IDC decision applied
  Resolved --> Closed
```



**Permissions**

- `ops_write` (TenantAdmin) for GRO case management and officer roster
- `content_write` for classification assignment
- `ops_read` for compliance dashboard and report generation

**Key data objects**

- ContentClassification (tier, rationale, assignedBy, assignedAt), GROCase (complaint, status, SLA timestamps, tier), ComplianceOfficer (role, name, email, residency), ComplianceReport

**Acceptance**

- Publishing is blocked for any title with a missing classification tier.
- GRO dashboard shows real-time SLA status (green / amber / breached) for all open cases.
- Escalation to Level 2 is logged with timestamp and reason; Level 3 with IDC case reference.
- Monthly compliance export passes MIB-compatible schema validation.

---

### 5.16 Accessibility & subtitle management (MIB 2026)

**FR-ACC-01**: Closed caption (CC) ingestion and validation: support CEA-608, CEA-708, WebVTT, SRT; validate synchronization, timing accuracy, non-speech sound annotations, and legibility (mixed case, contrast, no occlusion).  
**FR-ACC-02**: Audio description (AD) track management: ingest, version, and attach AD tracks to titles for visually-impaired compliance.  
**FR-ACC-03**: Indian Sign Language (ISL) video attachment: support sidecar ISL video asset per title for hearing-impaired viewers (as an alternative to CC).  
**FR-ACC-04**: Accessibility compliance gate: a configurable policy determines which compliance tier (CC only / CC + AD / CC + ISL) must be met before a title can be published. Defaults to MIB Feb 2026 requirements with a 36-month compliance window.  
**FR-ACC-05**: Caption QA scoring: automated checks for timing sync, spelling/grammar, speaker identification coverage, and on-screen occlusion risk. Score is surfaced in the QC queue.  
**FR-ACC-06**: Multi-language subtitle matrix: per-title view of all subtitle/CC languages ingested vs. required by rights window or regional policy.  
**FR-ACC-07**: Subtitle import/export: bulk ingest via ZIP (SRT/VTT per locale), export for partner delivery.

**Screens/navigation**

- Accessibility hub (`/accessibility`) — compliance posture overview
- Caption & subtitle editor (embedded in content details / processing pages)
- Audio description management (embedded in content details)
- Subtitle coverage matrix (`/catalog/localization` — extended with CC column)

**CRUD**

- Caption track: create/read/update/delete per title per locale; validate on upload
- AD track: create/read/update/delete per title
- ISL video: attach/detach per title
- Accessibility policy: create/read/update per tenant (which assets require which tier, by what date)

**Permissions**

- `pipeline_write` for track ingestion and QA
- `content_write` for compliance gate configuration
- `ops_read` for accessibility dashboard

**Key data objects**

- CaptionTrack (locale, format, syncScore, occlusionRisk, uploadedAt), AudioDescriptionTrack, ISLVideoAsset, AccessibilityPolicy (requiredTier, complianceDeadline, scope), AccessibilityAuditResult

**Acceptance**

- Uploading an SRT/VTT file triggers automated QA and returns a sync score within 60 seconds.
- A title with a failing CC sync score is flagged in the QC queue and cannot be published under a strict accessibility policy.
- Compliance dashboard shows per-title, per-locale coverage gaps against policy deadlines.
- MIB Feb 2026 compliance window is configurable per tenant; alerts fire at 90, 60, and 30 days before deadline.

---

### 5.17 Content release calendar & lifecycle automation

**FR-CAL-01**: Visual editorial calendar: month/week/day views of all scheduled publish events, rights window openings, content expirations, and EPG slots across regions.  
**FR-CAL-02**: Rights-based auto-publish/expire: content automatically transitions to Published or Archived when a RightsWindow opens or closes; requires no manual action.  
**FR-CAL-03**: Windowing progression: configurable release-window chains (e.g., Theatrical → TVOD → SVOD → AVOD → Free) with automatic tier-switching at each window boundary.  
**FR-CAL-04**: Regional stagger: a single title can have different publish dates per region, all managed in one calendar view with conflict detection.  
**FR-CAL-05**: Dark-launch / partner preview: pre-publish the asset to specified partner channels before public availability opens.  
**FR-CAL-06**: Expiry forecasting: dashboard showing titles expiring in the next 30/60/90 days with re-licensing prompt workflow.  
**FR-CAL-07**: Auto-archive on expiry: expired titles move to archive storage tier automatically; historical metadata is preserved and searchable.  
**FR-CAL-08**: Content lifecycle event log: every automated transition (publish, expire, archive, window change) is written to the audit trail with the triggering rule.

**Screens/navigation**

- Release calendar (`/catalog/calendar`) — visual timeline of all scheduling events
- Lifecycle rules (`/catalog/lifecycle`) — windowing chain and auto-archive policy config
- Expiry forecast dashboard (embedded in release calendar sidebar)

**CRUD**

- Calendar event: create (manual or rule-driven)/read/update/delete; drag-and-drop rescheduling
- Windowing chain: create/read/update/delete; attach to content type or specific title
- Auto-archive policy: create/read/update per tenant
- Expiry alert: configure thresholds (30/60/90 days), notification channel

**Permissions**

- `content_write` for calendar events and windowing chains
- `distribution_write` for regional stagger rules
- `ops_read` for expiry forecast dashboard

**Key data objects**

- CalendarEvent (title, region, eventType, scheduledAt, status), WindowingChain (steps: [{tier, offset, regions}]), LifecycleRule (triggerCondition, targetState, storageAction), ExpiryForecast

**Acceptance**

- Rights-window transitions fire within 5 minutes of the configured timestamp.
- Conflict detection flags overlapping events for the same title/region combination.
- Windowing chain switching is idempotent and audited (no double-transitions).
- Expiry forecast is accurate to within 1 day and triggers alerts via configured channels.

---

### 5.18 Partner & syndication hub

**FR-SYN-01**: Partner registry: create and manage distribution partner profiles with role-based access scopes, API credentials, and regional licensing agreements.  
**FR-SYN-02**: Content feed configuration: per-partner content feeds (RSS/Atom/custom JSON/XML) with metadata transformation templates (field mapping, language, format).  
**FR-SYN-03**: Rights enforcement per partner: content available to a partner is gated by the intersection of the platform's RightsWindows and the partner's licensing agreement scope (regions, date ranges, content types).  
**FR-SYN-04**: Asset delivery tracking: log and surface delivery status (asset manifest, metadata package, artwork) per partner per title.  
**FR-SYN-05**: Revenue share configuration: define per-partner revenue share percentage or fixed fee by content type; link to FinanceOps for reconciliation exports.  
**FR-SYN-06**: Partner self-service discovery: optional partner portal access to browse licensable content catalog, request titles, and view delivery status without entering the full CMS.  
**FR-SYN-07**: Syndication agreement lifecycle: track agreement status (active, expiring, expired, pending renewal) with alert thresholds.

**Screens/navigation**

- Partners list (`/platform/partners`)
- Partner details (profile, feed config, agreement, delivery log, revenue config)
- Content feed builder (embedded in partner details)
- Syndication agreement tracker (`/platform/partners/agreements`)

**CRUD**

- Partner: create/read/update/deactivate; invite partner user
- Feed: create/read/update/delete per partner; test-push action
- Agreement: create/read/update/archive; expiry alerts
- Delivery record: read/replay delivery; export

**Permissions**

- `platform_admin` (tenant-scoped) for partner management
- `monetization_read` for revenue share config view; `monetization_write` to edit
- `distribution_read` for rights enforcement view

**Key data objects**

- Partner (name, region, apiCredentials, accessScope), ContentFeed (partner, format, fieldMappings, lastPushedAt), SyndicationAgreement (partner, contentScope, regions, startDate, endDate, revenueShare), DeliveryRecord

**Acceptance**

- A content feed push is logged with timestamp, payload hash, and partner acknowledgement status.
- Rights enforcement prevents a title from appearing in a partner feed if the licensing agreement has expired.
- Revenue share export is reconciliation-ready (CSV with line-item breakdown per title, partner, and period).

---

### 5.19 Multi-CDN & delivery intelligence

**FR-CDN-01**: CDN provider registry: configure multiple CDN providers (e.g., Akamai, Cloudflare, AWS CloudFront, Fastly) with credentials, PoP regions, and cost tiers.  
**FR-CDN-02**: Traffic routing rules: policy-based routing by geography, device type, content type (live vs. VOD), user tier (subscriber vs. free), and time-of-day.  
**FR-CDN-03**: Automatic failover: if a CDN provider or PoP degrades (latency or error-rate threshold breached), traffic is re-routed to a standby provider within a configurable SLA (target: under 30 seconds).  
**FR-CDN-04**: Cost optimization: routing policies can include provider cost weights, enabling traffic to be steered to lowest-cost CDN without breaching quality thresholds.  
**FR-CDN-05**: Delivery health dashboard: real-time per-CDN metrics — origin hit rate, cache hit ratio, error rate, p95 latency, egress cost estimation.  
**FR-CDN-06**: Per-title CDN override: allow PipelineOps or DistributionOps to pin a specific title to a specific CDN (e.g., for a live event requiring a premium provider).  
**FR-CDN-07**: Protocol support flags: per-CDN configuration of supported protocols (HLS, DASH, CMAF, LL-HLS) and DRM license server endpoints.

**Screens/navigation**

- Multi-CDN configuration (`/distribution/cdn`)
- Delivery health dashboard (`/distribution/cdn/health`)
- Routing rules editor (embedded in CDN config)

**CRUD**

- CDN provider: create/read/update/deactivate
- Routing rule: create/read/update/delete; priority ordering
- Failover policy: create/read/update per tenant
- Per-title CDN override: set/clear; requires approval if `distribution_write` approval gate is enabled

**Permissions**

- `distribution_write` for routing rules and failover policy
- `distribution_read` for health dashboard
- Approvals required for production routing rule changes (per NFR-AUTH-03 sensitive-change pattern)

**Key data objects**

- CDNProvider (name, regions, costTierPerGB, protocols, credentials), RoutingRule (conditions, targetCDN, priority), FailoverPolicy (triggerThreshold, standbyProvider, detectionWindowSeconds), CDNHealthSnapshot

**Acceptance**

- Failover triggers automatically when a provider's error rate exceeds the configured threshold for the detection window duration.
- Routing rule changes are versioned and audited; rollback to previous rule set is supported.
- Cost estimation in the dashboard is updated hourly based on observed egress volume and provider rates.

---

### 5.20 Live event operations

**FR-LEV-01**: Live event lifecycle management: events are distinct from live channels and progress through a defined state machine (Planned → Pre-Show → Live → Post-Show → Archived).  
**FR-LEV-02**: Pre-event runbook: attach a structured pre-event checklist (asset prep, metadata ingestion, partner notifications, blackout configuration, slate readiness) with per-item completion tracking.  
**FR-LEV-03**: Concurrent viewer monitoring: real-time viewer count, peak concurrency, CDN egress rate, and error rate displayed during the Live state.  
**FR-LEV-04**: Post-event VOD conversion: automatic or operator-triggered conversion of the live stream recording to a VOD asset with metadata inheritance.  
**FR-LEV-05**: Live chat moderation queue: if live chat is enabled (tenant feature flag), moderation actions (hide, warn, ban) surface in the event operations console.  
**FR-LEV-06**: Multi-output routing: per-event configuration of delivery targets (OTT app, partner syndication, social simulcast endpoints) with per-target health status.  
**FR-LEV-07**: Incident log: operators can log events, resolutions, and actions during the live window; log is attached to the event audit record post-show.

**Screens/navigation**

- Live events list (`/distribution/live-events`)
- Live event detail (pre-event runbook, live ops console, post-event summary)
- Live ops console (concurrent viewers, CDN health, moderation queue, incident log) — accessible during Live state

**CRUD**

- Live event: create/read/update/delete; state transitions via workflow
- Pre-event checklist: create checklist template/read/update item completion
- Post-event VOD: trigger conversion/read status
- Incident log entry: create/read (append-only during live)

**Workflow**

```mermaid
stateDiagram-v2
  [*] --> Planned
  Planned --> PreShow: startPreShow
  PreShow --> Live: goLive
  Live --> PostShow: endEvent
  PostShow --> Archived: archiveComplete
  Live --> Cancelled: cancel (with forced archive)
```



**Permissions**

- `distribution_write` for event creation, state transitions, checklist management
- `ops_read` for live ops console monitoring
- `moderation_write` for live chat moderation actions

**Key data objects**

- LiveEvent (title, scheduledStart, state, outputs, cdnOverride), PreEventChecklistItem, ConcurrentViewerSnapshot, PostEventVOD, LiveIncidentLogEntry

**Acceptance**

- Pre-event checklist blocks the `goLive` transition unless all required items are checked (configurable per event type).
- Post-event VOD conversion preserves stream recording, inherits live event metadata, and enters the standard pipeline QC flow.
- Concurrent viewer chart updates at 10-second intervals during the Live state.
- Incident log entries are write-once during the live window; editable only by TenantAdmin post-show.

---

