# OTT CMS — Module Reference

**Document type:** Product and data model reference  
**Audience:** Stakeholders, solution architects, operators  
**Version:** 1.1 — aligned with demo-ready control plane (15-step operator path), Product Catalogue UX, and global field tooltips  
**Last updated:** 2026-05-21

---

## 1. Platform scope

The OTT CMS control plane is a multi-tenant web application for operating a streaming catalog. Operators manage titles, rights, media preparation, consumer-app merchandising, distribution policies, monetization, compliance, and organizational settings. Consumer playback applications read configuration produced here; billing settlement and full transcoder farms are outside this repository’s runtime scope unless integrated separately.

**Architecture layers:**

| Layer | Function |
|--------|----------|
| React UI | Operator screens, forms, tables, playback preview |
| NestJS API | REST endpoints, JWT authentication, tenant isolation, RBAC |
| PostgreSQL | Authoritative transactional store (Prisma ORM) |
| Object storage | Source video, posters, ad creatives (S3-compatible) |
| ClickHouse (optional) | Revenue and QoE analytics queries |

### 1.1 Operator UX — field tooltips

All modules expose **contextual help** on form and filter fields:

| Mechanism | Location | Behavior |
|-----------|----------|----------|
| FieldLabel | `src/components/common/FieldLabel.jsx` | Label text plus **?** icon; hover or keyboard focus shows tooltip |
| Hint catalog | `src/lib/fieldHints.js` | Central definitions grouped by module (content, monetization, platform, compliance, etc.) |
| HintIcon | Same component file | Standalone **?** on checkboxes, toggles, or file-picker rows where a separate label row is not used |

Tooltips explain what each input is for (business meaning, playback impact, publish gates). Checkbox and toggle rows use `title={H...}` or inline **?** where the control wraps the label.

---

## 2. Tenant, identity, and security

All catalog data is scoped to a **tenant** (organization). API requests carry a JWT and `x-tenant-key` header. Users belong to tenants through **memberships** linked to **roles** with permission keys (content, pipeline, distribution, monetization, moderation, platform admin, etc.).

### 2.1 Organization (tenant)

| Field | Description |
|--------|-------------|
| key | Unique slug identifier (e.g. `demo`) used in login and API routing |
| name | Display name shown in UI and branding |
| disabled | When true, non–platform-admin access is revoked |
| primaryDomain | Optional hostname for consumer-facing apps |
| branding | JSON structure for logos, colors, and app chrome |
| maxAssets | Quota: maximum catalog titles (null = unlimited) |
| maxProcessingMinutesMonth | Quota: monthly processing minutes cap |
| maxEventsPerDay | Quota: outbound notification cap |
| allowedRegionCodes | Comma-separated region codes allowed for new titles |

**Connections:** Parent container for every module below. Configured under Settings → Organizations.

### 2.2 Users and roles

| Entity | Field | Description |
|--------|--------|-------------|
| User | email | Login identifier (unique globally) |
| User | name | Display name in roster |
| User | status | active, invited, or suspended |
| Role | name | e.g. Admin, Editor (per tenant) |
| Role | permissions | Set of capability keys enforced on API routes |
| Membership | userId + roleId | Links one user to one tenant with one role |
| UserInvite | email, roleId, token, expiresAt | Pending invitation before first login |

**Connections:** Required for all authenticated operations. Moderation actions and audit events record actor identity.

---

## 3. Overview modules

### 3.1 Dashboard (`/dashboard`)

**Purpose:** Operational snapshot of catalog health, pipeline activity, and revenue signals.

| Area | Data source | Description |
|------|-------------|-------------|
| Catalog titles | Content API | Total count of titles in tenant catalog |
| Published | Content API | Titles with published visibility state |
| Active | Content API | Titles marked active for merchandising |
| Pipeline in flight | Pipeline jobs API | Jobs in queued or running state |
| Pipeline table | Pipeline jobs | Recent jobs with type, content ID, status, link to processing view |
| Recent catalog | Content API | Latest updated titles with open action to title detail |
| Revenue (30d) | Insights API | Top titles by performance when ClickHouse has data; **empty state** when no analytics rows (no fabricated amounts) |

**Connections:** Entry point to Content library, Ingest queue, Moderation, and Insights. KPIs aggregate data from Content and Pipeline domains.

### 3.2 Notifications (`/notifications`)

**Purpose:** Campaign and template management for operator-driven or system notifications.

| Field | Description |
|--------|-------------|
| template name / body | Reusable message templates |
| campaign name, channel, schedule | Outbound campaign definition |
| status | Draft, scheduled, sent |

**Connections:** Uses tenant quota `maxEventsPerDay`. Separate from moderation queue.

---

## 4. Content modules

### 4.1 Content library (`/content`)

**Purpose:** Searchable catalog of all titles (movies, series, live assets).

| Field | Description |
|--------|-------------|
| id | Unique catalog identifier (e.g. CNT-1001) |
| title | Primary display name |
| type | Content form factor (movie, series, etc.) |
| genre | Primary genre label used in ads blacklist and filters |
| status | Editorial lifecycle (Draft, Active, etc.) |
| region | Primary distribution region for compliance defaults |
| monetization | SVOD, AVOD, TVOD, or hybrid label |
| accessType | How the title is sold: Subscription Only, Rental, Purchase, Free |
| tvodRentalPrice / tvodPurchasePrice | Display prices for transactional models |
| language | Primary audio/language |
| description | Long-form synopsis |
| releaseDate | Theatrical or platform release date |
| ageRating | Content rating label |
| tags | Array of taxonomy tags |
| publishingStatus | Catalog publish state (e.g. Published, Unpublished) |
| visibility | Who can see the title when published |
| performanceMetric / performanceRevenue | Analytics-derived ranking fields |
| hasEpisodes | Whether series episode management applies |

**Toolbar filters (with tooltips):**

| Field | Description |
|--------|-------------|
| Search | Match title, ID, creator, or genre |
| Status | All, Active, Processing, Draft, Failed |
| Type | Content segment (Premium Series, UGC, etc.) |
| Region | Primary region filter (Global, India, SEA) |

**Connections:** Source for Collections rails, Rights windows, Pipeline jobs, Playback preview, Ads bindings, and Moderation cases (via contentId).

### 4.2 Create content (`/content/create`)

**Purpose:** Four-step wizard to register a new title and optionally upload media.

| Step | Fields | Description |
|------|--------|-------------|
| 1 — Basics | title, description, type, genre, language, region, releaseDate, ageRating, tags, monetization, accessType, TVOD prices, India classification tier | Core metadata persisted on create |
| 2 — Source | video file | Upload to object storage; triggers ingest pipeline jobs |
| 3 — Processing | job list | Shows jobs created from upload; retry controls |
| 4 — Done | — | Navigate to title detail or library |

**Connections:** Creates Content row → Pipeline ingest jobs → optional Processing detail. India tier links to Compliance classification.

### 4.3 Title detail (`/content/:id`)

**Purpose:** Single-title operations: metadata, assets, publish, playback simulation, ads, CDN override.

| Section | Fields | Description |
|---------|--------|-------------|
| Metadata | Same as library fields | Editable; saved via PATCH |
| Artwork | poster, thumbnail, banner, source video | Upload to object storage |
| Publishing | publishingStatus, visibility, Publish to catalog action | Controls catalog availability; **India classification** required when region is India; moderation cases do **not** auto-block publish |
| Playback preview | country, device, user tier, plan name, parental unlock, VPN flag | Inputs to playback-decision API |
| Playback result | allow, reason, delivery CDN, entitlement summary, remediation hints | Output of authorization engine |
| Ad configuration | adScenarioId, adCustomBindings, pre/mid/post-roll toggles | Binds monetization ad policy to title |
| CDN override | cdnOverrideProviderId | Forces specific CDN for this title |
| India classification | tier (U, UA7, UA13, UA16, A) | Required for publish when region is India |
| Activity | activity[] | Audit-style timeline strings |

**Connections:** Central hub linking Distribution (geo, DRM, CDN), Monetization (plans, ads), Pipeline (retry), Collections (add to rail).

### 4.4 Episodes (`/content/:id/episodes`)

**Purpose:** Season and episode management for series titles.

| Field | Description |
|--------|-------------|
| seasonNo, season name, season status | Season grouping |
| episodeNo, episode title, duration, status, releaseDate | Episode-level metadata |
| processing | Per-episode pipeline state label |

**Connections:** Child records of Content; episode-level ingest uses same Pipeline subsystem.

### 4.5 Processing detail (`/content/:id/processing`)

**Purpose:** Per-title view of pipeline jobs and retry actions.

| Field | Description |
|--------|-------------|
| job id | Unique job identifier |
| type | ingest, transcode, package, qc, live_vod |
| status | queued, running, succeeded, failed |
| progress | Percent complete (simulated in prototype) |
| inputUri / outputUri | Source and output storage paths |
| liveEventId | Present when job type is live_vod |

**Connections:** Created from Create/upload, Ingest queue form, or Live event VOD conversion.

### 4.6 App rails / Collections (`/collections`)

**Purpose:** Merchandising rows consumed by web and mobile apps (hero, Top 10, live strip, etc.).

| Field | Description |
|--------|-------------|
| name | Operator label for the rail |
| description | Internal notes |
| surface | Placement context: home, search, genre, live, detail, mobile, web |
| railKind | content (VOD only), live_channels, or mixed |
| clientKey | Stable API key for clients (e.g. home.top10) |
| appMetadata | JSON: display title, layout, badges for apps |
| status | draft, live, active, archived |
| position (per item) | Order within rail |
| contentId (VOD item) | Reference to catalog title |
| liveChannelId (channel item) | Reference to live channel |
| item metadata | Per-slot overrides (badge, label, art) |

**Connections:** References Content and LiveChannel. Distinct from automated Recommendation rules under Personalization.

---

## 5. Catalog modules

### 5.1 Rights and windows (`/catalog/rights`)

**Purpose:** License windows defining where and when content may be offered.

| Field | Description |
|--------|-------------|
| contentId | Optional; blank = catalog-wide or bundle window |
| region | Territory code (IN, EU, Global, etc.) |
| startDate | Window start (datetime) |
| endDate | Optional end; empty = open-ended |
| tier | svod, avod, tvod, free — business model for window |
| status | active or inactive |

**Connections:** Evaluated in Playback preview with Geo and Entitlement rules. CSV import for bulk load.

### 5.2 Taxonomy (`/catalog/taxonomy`)

**Purpose:** Curated tags and categories for search and filtering.

| Field | Description |
|--------|-------------|
| name | Tag label |
| category | Grouping (genre, theme, etc.) |
| curated | Whether operator-maintained vs algorithmic |

**Connections:** Aligns with Content.tags and Ads genre blacklist.

### 5.3 Localization (`/catalog/localization`)

**Purpose:** Locale-specific title and description variants.

| Field | Description |
|--------|-------------|
| contentId | Parent title |
| locale | BCP-47 or market code |
| title / description | Translated strings |
| subtitleStatus / audioStatus | Readiness of localized assets |

**Connections:** Child of Content; does not replace primary metadata row.

### 5.4 Release calendar (`/catalog/calendar`)

**Purpose:** Scheduled premiere and availability events across the catalog.

| Field | Description |
|--------|-------------|
| title, date, type | Calendar entry for planning |
| linked contentId | Optional association |

**Connections:** Planning layer above Rights windows and publishing status.

---

## 6. Pipeline modules

### 6.1 Ingest (`/pipeline/ingest`)

**Purpose:** Tenant-wide queue of media preparation jobs.

| Field | Description |
|--------|-------------|
| id | Job identifier |
| contentId | Target title |
| type | ingest, transcode, package, qc, live_vod |
| status | queued, running, succeeded, failed |
| progress | Completion percentage |
| inputUri | Source file location |
| updatedAt | Last state change |

**Queue job form:** contentId (select), type, optional inputUri.

**Connections:** Spawned by uploads and live event packaging. Links to Processing detail and Live events.

### 6.2 Transcode (`/pipeline/transcode`)

**Purpose:** Definition of output encoding profiles.

| Field | Description |
|--------|-------------|
| name | Profile label |
| resolution, bitrate, codec, format | Target technical spec (e.g. HLS) |
| isDefault | Default profile for new jobs |
| status | active / inactive |

**Connections:** Referenced conceptually by transcode jobs (worker integration external).

### 6.3 QC (`/pipeline/qc`)

**Purpose:** Quality-control policies applied before publish.

| Field | Description |
|--------|-------------|
| name | Policy name |
| checks | black_frames, freeze, loudness, caption_sync, resolution |
| blockPublish | Whether failed QC blocks publishing |

**Connections:** Evaluated during package/qc job stages.

### 6.4 Storage (`/pipeline/storage`)

**Purpose:** Tiering rules for object lifecycle (hot, warm, cold).

| Field | Description |
|--------|-------------|
| name, tier, triggerDays, contentType, status | When objects move between storage classes |

**Connections:** Applies to objects written by ingest/package jobs in object storage.

---

## 7. Distribution modules

### 7.1 DRM policies (`/distribution/drm`)

**Purpose:** Device and policy matrix for encrypted playback.

| Field | Description |
|--------|-------------|
| label | Operator-friendly name |
| devices | Comma-separated device classes (web, mobile, tv) |
| policy | DRM level or scheme identifier (e.g. L1, L3) |
| status | active / inactive |

**Connections:** Included in Playback decision evaluation when active policies exist.

### 7.2 Geo policy (`/distribution/geo`)

**Purpose:** Regional and VPN rules for playback authorization.

| Field | Description |
|--------|-------------|
| rule | Human-readable rule name |
| match | Match expression (e.g. country:IN, Geo = IN) |
| action | Allow or block semantics for matched requests |
| vpn | VPN / datacenter handling tier |

**Connections:** Combined with Rights windows and Entitlements in playback-decision API.

### 7.3 Live and EPG (`/distribution/live`)

**Purpose:** Linear channel definitions and program guide identifiers.

| Field | Description |
|--------|-------------|
| name | Channel display name |
| type | Channel class (linear, event, etc.) |
| epgId | Unique EPG identifier (per tenant) |
| adBreak | Ad break configuration label |
| status | active / inactive |

**Connections:** Placed on Collections live rails via CollectionLiveChannelItem. Related to EpgProgram schedule rows.

### 7.4 Catch-up and DVR (`/distribution/catchup`)

**Purpose:** Time-shift and replay policies by region.

| Field | Description |
|--------|-------------|
| rule, region, retention, status | How long replays remain available |

**Connections:** Extends Live channel viewer experience (consumer apps).

### 7.5 CDN (`/distribution/cdn`)

**Purpose:** CDN providers, routing rules, and failover history.

| Field | Description |
|--------|-------------|
| provider name, status | Origin/CDN vendor |
| routing rule | Mapping region or content type to provider |
| failover event | Historical switch log |

**Connections:** Playback decision selects CDN unless title-level override set on Content.

### 7.6 Live events (`/distribution/live-events`)

**Purpose:** Scheduled live productions with checklist, metrics, and post-show VOD.

| Field | Description |
|--------|-------------|
| title, scheduledStart, status | planned, pre_show, live, post_show, archived, cancelled |
| checklist items | Pre-event tasks with completed flag |
| metrics samples | Concurrent viewers, health |
| incidents | Operational issues log |

**Connections:** Can spawn live_vod Pipeline jobs linked to Content titles.

---

## 8. Monetization modules

### 8.1 Product catalogue (`/product-catalogue`, `/product-catalogue/:id`)

**Purpose:** Primary SVOD product UX — **packs** with publish workflow, platform concurrency, and **content entitlements** (partner / VOD / live). Route `/subscriptions` redirects here.

**List view (`/product-catalogue`)**

| Field | Description |
|--------|-------------|
| Pack Type filter | companion_pack, base_pack, add_on_pack |
| Pack Status filter | Active (published) vs inactive (draft) |
| Title search | Filter by pack name |
| CREATE PRODUCT | Creates pack and opens detail form |

**Pack detail (`/product-catalogue/:id`)**

| Field | Description |
|--------|-------------|
| packType | Pack class shown in catalogue (companion, base, add-on) |
| name | Product name — **must match** playback preview **plan** when published |
| concurrency | Max simultaneous streams for the pack |
| platforms | Per-device limits: ATV, mobile, tablet, web (enabled + numeric limit) |
| commissionStart / commissionEnd | Commission term dates (optional) |
| createdByLabel / modifiedByLabel | Audit labels (read-only) |
| published | Publish / unpublish toggles consumer availability |
| status | active / inactive row state |

**Content entitlement modal (ADD/EDIT)**

| Field | Description |
|--------|-------------|
| allInclusive | Entitle all partners, VOD titles, and live channels |
| partnerNames | Syndication partners from Settings → Partners (tenant catalog only) |
| vodContentIds | Catalog title IDs included in pack |
| liveChannelIds | Live channel IDs from Live & EPG |

**Backend sync:** On publish, pack maps to `SubscriptionPlan` and `EntitlementRule` rows so **playback-decision** evaluates subscriber + plan against real entitlements.

**Connections:** Playback preview (plan name), partner feeds, Collections (entitled VOD/live), Live channels.

### 8.2 Legacy subscriptions (`/monetization/billing` and archived matrix UI)

**Purpose:** Classic plan catalog, entitlement matrix rows, and payment rails — still API-backed; superseded in demo nav by Product catalogue.

| Area | Notes |
|------|--------|
| Plan catalog | name, price, quality, devices, access, status, featured |
| Entitlement matrix | plan, regions, devices, access (multiple rows per plan) |
| Payment rails | Checkout provider configuration (no live PSP in repo) |

**Connections:** Same playback rules as product packs when plan names align.

### 8.3 Ad catalogue (`/ad-catalogue`)

**Purpose:** Lightweight **ad scenario** list (status, search, create, activate/deactivate). Full creatives, targeting, and genre policy remain on Ad configuration.

| Field | Description |
|--------|-------------|
| Status filter | Active vs draft scenarios |
| Title search | Scenario name |
| scenario row | title, coverage, behavior, status, VAST template |

**Connections:** Title detail **Ad scenario** dropdown; `/ads` for advanced editing.

### 8.4 Ad configuration (`/ads`)

**Purpose:** Ad-supported monetization: scenarios, targeting, genre policy, creatives.

**Ad scenarios**

| Field | Description |
|--------|-------------|
| title | Scenario name |
| coverage | Catalog portion affected (e.g. AVOD %) |
| behavior | Mid-roll pattern description |
| status | active / draft |
| vastEndpointTemplate | VAST URL template with placeholders |

**Targeting keys**

| Field | Description |
|--------|-------------|
| key, value, scope | Key-value pairs for ad servers (content_id, region, etc.) |

**Genre blacklist**

| Field | Description |
|--------|-------------|
| genre | Genres where ads must not run |

**Ad creatives**

| Field | Description |
|--------|-------------|
| name | Creative label |
| objectKey, mimeType, durationSec | Uploaded video asset in storage |

**Connections:** Content.adScenarioId and adCustomBindings on title detail. Genre blacklist uses Content.genre.

### 8.5 Coupons (`/monetization/coupons`)

| Field | Description |
|--------|-------------|
| code, type, value, cap, redeemed, expires, status | Promotional discount definitions |

### 8.6 Tax (`/monetization/tax`)

| Field | Description |
|--------|-------------|
| region, provider, rate, invoice, status | Tax calculation rails per region |

### 8.7 FAST (`/monetization/fast`)

| Field | Description |
|--------|-------------|
| name, epgSlots, fillRate, ssp, status | Free ad-supported TV channel config |

### 8.8 SSAI (`/monetization/ssai`)

| Field | Description |
|--------|-------------|
| property, adServer, breakStyle, beacon, status | Server-side ad insertion settings |

---

## 9. Insights modules

### 9.1 Analytics (`/analytics`)

**Purpose:** Aggregated usage dashboards (session, engagement) when analytics backend is configured.

**Connections:** Feeds from event pipeline (ClickHouse optional).

### 9.2 QoE (`/insights/qoe`)

**Purpose:** Playback quality metrics — rebuffer ratio, startup time, error rate.

**Connections:** Requires ClickHouse or external telemetry ingest.

### 9.3 Revenue (`/insights/revenue`)

**Purpose:** Revenue breakdown by stream type (SVOD, AVOD, TVOD).

| Field | Description |
|--------|-------------|
| stream | Revenue category label |
| amount | Monetary amount for period |
| share | Percentage of total |
| trend | Period-over-period direction |

**Connections:** Export CSV for finance; data from revenue-breakdown API.

---

## 10. Operations modules

### 10.1 Moderation (`/moderation`)

**Purpose:** Review queue for policy, legal, and brand compliance before release.

| Field | Description |
|--------|-------------|
| caseCode | Human-readable case ID |
| title | Subject of review |
| reason | Why item entered queue |
| severity | Low, Medium, High |
| source | Originating system (Catalog QA, User report, etc.) |
| status | Pending, Approved, Rejected, Review, Escalated |
| contentId | Optional link to catalog title |

**Actions:** Approve, Request changes, Escalate, Reject (single or bulk on pending cases).

**Connections:** Gates publishing workflow with Content. Independent from Notifications.

### 10.2 Users (`/users`)

**Purpose:** Tenant staff roster, invitations, and role assignment.

**Connections:** IAM for all modules. Role permissions gate write access.

### 10.3 Roles (`/operations/rbac`)

**Purpose:** Permission matrix per role name.

**Connections:** Defines API access for Users memberships.

### 10.4 Audit log (`/operations/audit`)

**Purpose:** Immutable-style event list of operator actions.

**Connections:** Cross-cutting record from API mutations.

### 10.5 Approvals (`/operations/approvals`)

| Field | Description |
|--------|-------------|
| action, targetType, targetId, payload, status | Maker-checker workflow for sensitive changes |

### 10.6 Test automation (`/operations/qa`)

**Purpose:** Catalog of automated test cases, Playwright execution, and run results.

**Connections:** Validates demo path modules via API and UI; not part of consumer runtime.

---

## 11. Compliance modules

### 11.1 Privacy (`/compliance/privacy`)

**Purpose:** Data subject and privacy program records (retention, consent).

### 11.2 Regional (`/compliance/regional`)

**Purpose:** Region-specific compliance rule templates.

### 11.3 India (`/compliance/india`)

**Purpose:** India-specific classification (GRO cases, compliance officers, content tiers).

| Field | Description |
|--------|-------------|
| classification tier | U, UA7, UA13, UA16, A on Content |
| GRO case | Grievance redressal workflow fields |
| officer | Registered compliance officer contacts |

**Connections:** Publish to catalog for IN region requires classification on title detail.

---

## 12. Settings modules

### 12.1 Organizations (`/platform/tenants`)

**Purpose:** Multi-tenant control plane administration.

Covers tenant create, branding JSON, domains, encrypted secrets, quotas (see section 2.1).

### 12.2 Feature flags (`/platform/flags`)

| Field | Description |
|--------|-------------|
| key, enabled, rollout | Percentage rollout for feature toggles |

### 12.3 Webhooks (`/platform/webhooks`)

| Field | Description |
|--------|-------------|
| url, events, secret, status | Outbound HTTP notification endpoints |
| delivery | Per-event delivery attempt log |

### 12.4 Integrations (`/platform/integrations`)

**Purpose:** Third-party connection registry (SSO, billing, analytics).

### 12.5 Partners (`/platform/partners`)

**Purpose:** Syndication partners and feed agreements.

---

## 13. Playback authorization (cross-cutting)

The playback-decision service evaluates whether a viewer request would be allowed. Inputs and outputs:

| Input | Role |
|--------|------|
| contentId | Title being played |
| country | Viewer territory |
| deviceType | web, mobile, tv |
| userTier | anonymous, registered, subscriber |
| plan | Plan name from **Product catalogue** (published pack) or legacy subscription plan |
| parentalUnlocked | Parental PIN satisfied |
| vpn | VPN detected flag |

| Output | Role |
|--------|------|
| allow | yes / no |
| reason | Primary denial or approval code |
| delivery | Selected CDN provider |
| entitlement | Matched plan, regions, access |
| remediationHints | Operator-facing fix suggestions |

**Evaluation order (conceptual):** Geo rules → Rights windows → **Product pack / entitlement rules** (if subscriber + plan) → Parental / classification → DRM presence → CDN selection → Ad policy attachment.

```mermaid
flowchart TD
  A[Playback request] --> B[Geo policy rules]
  B --> C[Rights windows]
  C --> D{Subscriber with plan?}
  D -->|Yes| E[Product pack entitlements]
  D -->|No| F[Monetization mode AVOD/TVOD/Free]
  E --> G[Parental and classification]
  F --> G
  G --> H[DRM policies]
  H --> I[CDN routing or override]
  I --> J[Ad scenario on title]
  J --> K[Allow / Deny response]
```

---

## 14. End-to-end content lifecycle

```mermaid
flowchart LR
  subgraph Ingestion
    CREATE[Create content]
    UPLOAD[Source upload]
    PIPE[Pipeline jobs]
  end
  subgraph Catalog
    RIGHTS[Rights windows]
    META[Title metadata]
    PUB[Publish]
  end
  subgraph Distribution
    GEO[Geo policy]
    DRM[DRM]
    CDN[CDN]
  end
  subgraph Merchandising
    COLL[App rails]
  end
  subgraph Monetization
    PACK[Product packs]
    ENT[Pack entitlements]
    ADS[Ad config]
  end
  subgraph Playback
    PREVIEW[Playback preview]
  end
  CREATE --> UPLOAD --> PIPE --> META
  META --> RIGHTS --> PUB
  PUB --> GEO
  PUB --> DRM
  PUB --> CDN
  PUB --> COLL
  PACK --> ENT --> PREVIEW
  ADS --> PREVIEW
  GEO --> PREVIEW
  DRM --> PREVIEW
  RIGHTS --> PREVIEW
  CDN --> PREVIEW
```

---

## 15. Demo path module map (15 operator steps)

The standard demonstration sequence and primary linkages:

| Step | Module | Primary outputs consumed by |
|------|--------|----------------------------|
| 1 | Dashboard | All domains (read-only KPIs) |
| 2 | Create content | Content, Pipeline |
| 3 | Content library / detail | Rights, Distribution, Monetization, Collections |
| 4 | Rights | Playback preview |
| 5 | Pipeline ingest | Processing detail |
| 6 | Collections | Consumer apps (via clientKey + items) |
| 7 | Geo policy | Playback preview |
| 8 | DRM | Playback preview |
| 9 | Live and EPG | Collections (live rails) |
| 10 | Product catalogue | Publish pack, content entitlement, playback preview (plan name) |
| 11 | Ad catalogue (+ `/ads` advanced) | Title detail ad scenario binding |
| 12 | Moderation | Case workflow (does not auto-block publish) |
| 13 | Users | API access control |
| 14 | Organizations | Tenant isolation |
| 15 | Revenue | Finance reporting |

```mermaid
flowchart TB
  TENANT[Tenant / Organization]
  TENANT --> CONTENT[Content catalog]
  TENANT --> USERS[IAM Users]
  CONTENT --> PIPELINE[Pipeline]
  CONTENT --> RIGHTS[Rights]
  CONTENT --> COLL[Collections]
  CONTENT --> MOD[Moderation]
  RIGHTS --> PLAYBACK[Playback decision]
  GEO[Geo] --> PLAYBACK
  DRM[DRM] --> PLAYBACK
  CDN[CDN] --> PLAYBACK
  PACK[Product packs] --> ENT[Pack entitlements]
  ENT --> PLAYBACK
  ADS[Ad scenarios] --> CONTENT
  ADCAT[Ad catalogue] --> ADS
  LIVE[Live channels] --> COLL
  PIPELINE --> CONTENT
  INSIGHTS[Revenue insights] --> TENANT
```

---

## 16. Module dependency summary

| Module | Depends on | Used by |
|--------|------------|---------|
| Content | Tenant, IAM | Collections, Rights, Pipeline, Ads, Moderation, Playback |
| Rights | Content (optional) | Playback |
| Pipeline | Content | Dashboard, Processing, Live events |
| Collections | Content, LiveChannel | Consumer apps |
| Geo / DRM / CDN | Tenant | Playback |
| Product packs | Tenant, Partners, Content, LiveChannel | Playback, SubscriptionPlan sync |
| Pack entitlements | ProductPack | Playback (VOD/live/partner scope) |
| Subscription plans (legacy) | Tenant | Entitlements, Playback |
| Entitlement rules (legacy) | Plan names (string) | Playback |
| Ads | Tenant, Content.genre | Content ad policy, Playback ad cues |
| LiveChannel | Tenant | Collections, EPG |
| Moderation | Content (optional) | Release process |
| Users / Roles | Tenant | All write APIs |
| Organizations | Platform admin | All tenants |
| Revenue | Analytics store | Dashboard, Insights export |

---

## Document control

| Item | Value |
|------|--------|
| Title | OTT CMS Module Reference |
| Source | Application schema (Prisma), UI modules, distribution playback service |
| PDF | docs/OTT_CMS_MODULE_REFERENCE.pdf |
| Regenerate PDF | `npm run docs:module-reference-pdf` (from `docs/OTT_CMS_MODULE_REFERENCE.md`) |
| Field tooltips | `src/lib/fieldHints.js`, `src/components/common/FieldLabel.jsx` |
