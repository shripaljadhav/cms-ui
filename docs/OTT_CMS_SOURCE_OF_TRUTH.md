# OTT CMS — Source of Truth (Enterprise, India + Global)

This document is the **single source of truth** for what we are building and **why**.  
Scope: **multi-tenant, enterprise-grade OTT CMS** covering **VOD + Live/FAST + UGC/Creator** with strong governance.

## 1) Positioning (what we are)

- **Product type**: OTT **control plane** + **media supply chain** + **distribution policy** + **monetization config** + **insights** + **integrations** in one console.
- **Target posture**: **Enterprise** (audit, approvals, policy-as-code, compliance, SLOs).
- **Deployment**: local-first dev/test → cloud later (adapters for vendors where needed).

## 2) Competitive landscape (India + global)

### 2.1 India: white-label / operator platforms

#### Tata Play Binge PaaS / White Label (OTT aggregation PaaS)

- **Positioning**: operators/broadcasters launch an **OTT aggregator** (one app, one subscription UX spanning multiple OTT partner services).
- **Public claims**: CMS, partner app management via API/SDK, unified search, QoE monitoring, analytics, recommendations, cloud/on‑prem.
- **Implication**: strong in **aggregation + operator execution**; less emphasis publicly on deep **supply-chain workflow + governance** beyond aggregation.
- **Sources**:
  - `https://ottverse.com/tata-play-binge-paas-launched/`
  - (vendor page referenced publicly) `http://www.tatasky.com/binge-whitelabel`

#### Planetcast (NEXC) — OTT + FAST + ad-tech + managed ops

- **Positioning**: unified media operations + “FAST-in-a-box”, SSAI/DAI, broadcast-grade delivery; often sold as infrastructure + managed operations.
- **Public claims**: unified streaming engine, advanced DAI/SSAI, low-latency live, 24/7 managed services, end-to-end media engine.
- **Implication**: strong in **FAST workflows + ad-tech + broadcast-grade ops**; our differentiation must be **governance + explainability + multi-tenant productization** plus equal FAST capability.
- Sources:
  - `https://www.planetc.net/solutions/streaming-platform-solutions`

#### VPlayed (Contus), Muvi (India-focused OTT vendors)

- **Positioning**: white-label OTT platforms with CMS + monetization + DRM; strong in “time-to-launch” and breadth of feature checklists.
- **Implication**: we win by **enterprise governance**, **operational excellence**, and **policy explainability**, not just feature breadth.
- Sources:
  - `https://www.vplayed.com/ott-video-solution.php`
  - `https://www.muvi.com/playout/features/most-advanced-cms/`

### 2.2 Global: end-to-end platforms & enterprise stacks

- **Kaltura**: unified live+VOD control plane, metadata schemes, packaging/DRM, monetization models.  
Source: `https://corp.kaltura.com/cloud-tv/cloud-tv-platform`
- **Brightcove OTT + SSAI**: OTT apps + CMS APIs + SSAI productization.  
Sources: `https://www.brightcove.com/products/ott`, `https://ssai.support.brightcove.com/getting-started/video-cloud-ssai-overview.html`
- **Synamedia Go**: SaaS OTT platform, modular monetization packs + rights/security ecosystem.  
Source: `https://www.synamedia.com/product/synamedia-go/`
- **Amagi**: FAST/broadcast-focused unified control layer (ingest→scheduling→playout→ad delivery→analytics).  
Source: `https://www.amagi.com/products/amagi-now`
- **Accedo**: VCMS + app orchestration; availability/DRM/experience management.  
Source: `http://accedo.one/knowledge/all-you-need-to-know-about-accedo-ones-cloud-based-video-content-management-tool`
- **Quickplay**: cloud-native OTT suite; often combined with hyperscalers and AI partners.  
Source: `https://quickplay.com/products/`
- **Vimeo OTT**: SVOD-first; DRM as enterprise add-on.  
Source: `https://help.vimeo.com/hc/en-us/articles/12426980146065-What-is-Vimeo-OTT`

### 2.3 Best-of-breed components (buyers compare module-by-module)

- **Billing/entitlements/churn**: Evergent.  
Source: `https://evergent.com/evergent-monetization-platform/`
- **Supply-chain orchestration**: Dalet Flex (workflow + semantic search + packaging/distribution tracking).  
Source: `https://dalet.com/products/flex/`
- **Player analytics + SSAI measurement**: Bitmovin.  
Source: `https://developer.bitmovin.com/playback/docs/analytics-package`
- **Hyperscaler primitives**: AWS Elemental stack (MediaLive/MediaPackage/MediaConvert) + partner CMS/workflow.  
Source: `https://aws.amazon.com/media-services/elemental/`

## 3) “Best in the world” requirements (enterprise checklist)

### 3.1 Control-plane (CMS operating system)

**Non-negotiables**

- **Multi-tenant** isolation (data, quotas, auth boundaries).
- **SSO/SAML/OIDC**, **MFA**, **SCIM** provisioning.
- **RBAC/ABAC** with scopes: tenant, region, catalog slice, finance, ads, ops.
- **Immutable audit**: exportable, retention controls, legal hold, tamper-evidence.
- **Workflow engine**: approval gates, SLA timers, escalations, state machines.
- **Search**: faceted, saved views, query presets, bulk ops, import/export.

### 3.2 Media supply chain (pipeline + QC)

**Non-negotiables**

- Ingest: resumable uploads, checksums, partner ingest, malware scan hooks.
- Transcode ladders, CMAF, HLS/DASH, captions/subtitles, artwork processing.
- QC: black/freeze/loudness/caption sync, policy gating, retries.
- Deterministic job orchestration: idempotency, step-level logs, “why failed” explainability.

### 3.3 Distribution (DRM + geo + live/FAST)

**Non-negotiables**

- DRM abstraction: Widevine/FairPlay/PlayReady policy mapping, key rotation scheduling.
- Geo/VPN policy engine: rules, overrides, travel, portability, token binding.
- Live/FAST: channels, EPG ingest (XMLTV), scheduling, slate, catchup/DVR windows.

### 3.4 Monetization (enterprise depth)

**Non-negotiables**

- Product catalog: SVOD/TVOD/AVOD/hybrid, bundles, add-ons, regional pricing.
- Entitlements: concurrency, downloads, household rules, purchase windows.
- India-ready: **GST** invoicing/export; UPI/payment rails integration patterns.
- SSAI: break rules, measurement, fill-rate monitoring, policy enforcement.

### 3.5 Insights + Observability

**Non-negotiables**

- QoE: startup p95, rebuffer, errors; device/CDN/region drill-down.
- Revenue: stream mix, cohort analysis, finance-ready exports.
- Ops: alerting and SLOs for ingest/transcode failure rates, DRM issues, webhook delivery health.

### 3.6 Integrations

**Non-negotiables**

- Webhooks: signatures, retries, delivery tracking, replay.
- Connector framework: metadata providers, CRM, support, ads, billing, warehouse.

## 4) How we beat Tata Play Binge PaaS and Planetcast (explicit “win conditions”)

### 4.1 Beating Tata Play Binge (aggregation PaaS)

We win by offering **aggregation + enterprise-grade ops**:

- **Policy explainability**: every playback/content decision yields a machine-readable “why” (geo/rights/entitlement/drm/ads).
- **Governance layer**: approval gates, legal hold, audit exports across all sensitive changes.
- **Unified supply-chain**: deep ingest→QC→package→publish orchestration (not just partner app aggregation).
- **Multi-tenant productization**: per-tenant rules + self-serve admin + safe guardrails.

### 4.2 Beating Planetcast (FAST + SSAI + managed ops)

We win by combining FAST parity with **productized governance + developer-friendly APIs**:

- FAST workflows: scheduling, EPG tooling, catchup windows, break templates.
- SSAI control plane: per-surface break rules, measurement, audit, change approvals.
- “Operator-grade operations” dashboards: MTTR, incident timelines, end-to-end traceability per channel/program.

## 5) Implementation epics (requirements + acceptance criteria)

### Epic A — Enterprise identity & governance

- **SSO/OIDC/SAML + SCIM**.
- **Audit v2**: retention, export, legal hold, tamper-evidence.
- **Approvals**: DRM/geo/tax/ads changes require approval workflow.
**Acceptance**
- Any sensitive config change is blocked until approved; approvals are auditable and exportable.

### Epic B — Workflow engine

- Per-domain state machines: content publish, pipeline, rights, integrations.
**Acceptance**
- “Why blocked” is visible for any asset/channel/config with exact rule + approver history.

### Epic C — Supply chain maturity

- Deterministic DAG orchestration, idempotency, retries, step-level logs.
- QC policy gating integrated into publish eligibility.
**Acceptance**
- Re-running a job does not duplicate outputs; failures are retriable and explainable.

### Epic D — Distribution policy engine

- DRM policy mapping + geo/VPN rules + travel/portability.
**Acceptance**
- Playback decision API returns allow/deny plus applied rule set and remediation hints.

### Epic E — Monetization depth

- Product catalog, entitlements, concurrency, India tax exports.
- SSAI config + measurement + governance gates.
**Acceptance**
- Finance exports reconcile; entitlement checks produce explainable decisions.

### Epic F — Insights + operational SLOs

- Event ingestion + analytics + anomaly detection.
**Acceptance**
- QoE regression alerts and drill-down to root-cause candidates (device/CDN/build).

### Epic G — Integration platform

- Webhook signatures, delivery tracking, replay; connector SDK.
**Acceptance**
- Every delivery is traceable; failed deliveries retry with backoff; replay works.

## 6) KPIs (measured weekly)

- **Publish lead time** (ingest start → publish): p50/p95
- **Pipeline success rate** per step
- **MTTR** for pipeline incidents
- **Webhook delivery success rate** + retry volume
- **QoE**: startup p95, rebuffer %, error %
- **Revenue**: fill rate, ARPU, churn (where available)

## 7) Packaging (enterprise)

### Core

CMS + pipeline + distribution policy basics + monetization config + basic insights + webhooks.

### Add-ons

SSO/SCIM, advanced audit/legal hold, approvals/workflow, FAST advanced ops, advanced SSAI measurement, AI ops, compliance packs, warehouse exports.