# Implementation status

**SRS source of truth:** modular chapters under [`docs/srs/README.md`](srs/README.md) (§0–§16); [`docs/SRS_OTT_CMS.md`](SRS_OTT_CMS.md) is the stable entry pointer.  
**Product audit (tracked backlog):** [`docs/PRODUCT_AUDIT.md`](PRODUCT_AUDIT.md) — gaps, removed mock UI, industry flow, P0–P3 tasks.  
**Operator flow map:** [`docs/OPERATOR_FLOW.md`](OPERATOR_FLOW.md) — how page/rail/pack concepts link to this repo (reference only, not UI copy).  
**This file:** separates (1) what the **full SRS product** still requires from (2) what is **left to improve in this repository**’s local control-plane UI + API.

**Data policy (this codebase):** No client-side mock catalog, no `getContentById` fallback to static JSON on API failure, no `src/data/mock*.js` fixtures. Surfaces without a backing API use `GET /api/features/:key`, which returns `[]` until those modules persist data. Dashboard KPIs use control-plane APIs only (content list, pipeline jobs, revenue breakdown, `/health`); subscriber/ad “business KPIs” are not fabricated in the UI.

---

## 1) Full SRS product — what is still left

The SRS describes an **18‑month, enterprise** platform ([`docs/srs/14-delivery-plan.md`](srs/14-delivery-plan.md) §14). **This repository does not deliver that full product.** Remaining work for **SRS completeness** includes:

### 1.1 Phase coverage (§14.1)

| SRS phase | Scope (abbrev.) | Relative to SRS |
|-----------|------------------|-----------------|
| **0** | Auth, RBAC, audit, tenant isolation, runbook | **Partial** — local JWT + RBAC surfaces ≠ OIDC/SSO, SCIM, break-glass, full audit/retention/approvals |
| **1** | Core CMS, pipeline, publish + India classification gates | **Partial** — CRUD and gates exist; faceted search, localization depth, full validation engine, production pipeline SLOs not met |
| **2** | Distribution, live/FAST, playback explainability, multi-CDN | **Partial** — many policies and UIs exist; EPG/XMLTV depth, full FAST ops, key-rotation workflows, full §11.20/§11.21 depth not met |
| **3** | Monetization + creator + syndication hub | **Not at SRS depth** |
| **4** | Insights, analytics, ops, GRO/compliance | **Not at SRS depth** |
| **5** | Personalization, engagement, release calendar | **Not at SRS depth** |
| **6** | Accessibility (MIB), live events to full spec | **Not at SRS depth** |
| **7** | Enterprise scale, SSO/SCIM hardening, AI CDN steering, MIB sweep, grievance integrations | **Not at SRS depth** |

### 1.2 Phase exit criteria (§14.2) — all still open for a formal SRS release

- Functional acceptance **per phase** complete  
- Security checks (**authz / tenant isolation**) signed off  
- **p95** performance targets **verified** for designated endpoints  
- **Observability** dashboards and **alerts** at SRS level  
- **API, operations, and release** documentation complete  

### 1.3 Architecture & NFRs (SRS §3–4, §12)

Not delivered to spec by this repo alone (would be program-level work):

- **Runtime:** Temporal workers, Kafka, OpenSearch, ClickHouse, WebSocket realtime gateway as in §3.1  
- **Security:** OIDC token validation + key rotation, secrets encrypted at rest, tamper-evident audit, ABAC, break-glass  
- **Reliability:** Webhook **retry + replay**, idempotent job orchestration **verified** at scale  
- **Observability:** Structured logs, traces, metrics; **correlation id** end-to-end for assets/jobs  
- **API contract (§12):** Standard `{ data, meta }` envelope, **idempotency** store, full **error code** registry  

### 1.4 Representative functional gaps (SRS §5 / §11 — non-exhaustive)

- **Tenant admin:** Full tenant wizard, quotas, domains, KMS-backed secrets (FR-TEN-*)  
- **IAM:** Invite flows, OIDC/SSO, SCIM, approval queues for sensitive changes (FR-IAM-*, FR-AUD-*)  
- **Catalog:** Faceted search, saved views, full localization and policy validation (FR-CAT-*)  
- **Pipeline:** Resumable uploads + checksum, worker-backed steps, realtime progress to UI (FR-PIPE-*)  
- **UGC / moderation:** Creator portal and automated scan pipeline to SRS depth (FR-UGC, FR-MOD)  
- **Distribution / live:** Full EPG ingest, DVR/catchup depth, FAST scheduling tools to spec (FR-LIVE, FR-FAST)  
- **Monetization:** Runtime entitlements, billing integrations, full India tax operational story (FR-MON-*)  
- **Personalization, gamification, compliance (India GRO), partners, accessibility** — phases **3–7** in §14  

For screen-level detail, use **[`docs/srs/11-ui-specification.md`](srs/11-ui-specification.md)** (§11) and module sections in **[`docs/srs/05-modules-functional-requirements.md`](srs/05-modules-functional-requirements.md)** (§5).

---

## 2) This repository — what is still left

This is the **local control-plane application** (React UI + Nest + Prisma + Postgres). It is an **advanced prototype**: real persistence on many paths, but **not** SRS phase-complete.

### 2.1 Working today (local stack)

| Area | In this repo (local API + Postgres) |
|------|-------------------------------------|
| Auth | Login, register, JWT, tenant; 401 → login with `from` (except failed auth calls) |
| Content | Library, create, detail edit, seasons/episodes, CSV export of filtered rows |
| Publish | Server enforces metadata + India classification before first publish; UI for India tier |
| Pipeline | Jobs/profiles/QC/storage APIs wired; UI varies by screen; not production media workers |
| IAM / audit / RBAC | IAM UI + `RequirePermissions`; audit list + interceptor; not a full policy engine |
| App rails & collections | VOD and/or live lineups, mixed rails, client key + metadata, duplicate/reorder/bulk add |
| Rights & windows | Create, edit, status, CSV import with row-level errors |
| Distribution / monetization / insights / platform | **Partial** — geo, coupons, DRM CRUD; plans, entitlements, payment/tax rails, ads CRUD; webhooks + test; revenue list + CSV; FAST + SSAI CRUD; live channels + catch-up CRUD |
| **QA automation (demo flow)** | **Covered** | 88 catalog cases; Playwright UI + API tests; hub at `/operations/qa` — see [QA_AUTOMATION.md](QA_AUTOMATION.md) |

Run instructions: [README.md](../README.md).

### 2.2 “Rails” in the UI (word disambiguation)

| Term | Meaning | Where |
|------|---------|--------|
| **App merchandising rails** | Rows for product surfaces (Top 10, live strips, mixed carousels) | **Content & catalog → App rails & collections** |
| **Payment rails** | Billing-rail configuration records | **Monetization → Subscriptions** (Payment rails) or sidebar **Payment rails** |
| **Tax rails** | Region tax + invoice template rows | **Tax & invoicing** or sidebar **Tax rails** |

Typical flow: create **live channels** under **Distribution → Live & EPG**, then add them on a **Live** or **Mixed** rail under **App rails & collections**.

### 2.3 Phase alignment — SRS completeness vs this repo

Tables below: **SRS** = completeness against the modular SRS ([`docs/srs/README.md`](srs/README.md)). **Repo** = meaningful coverage in **this** codebase (not equal to SRS done).

#### Phase 0 — Foundation (SRS §14.1)

| Item | SRS | Repo | Notes |
|------|-----|------|--------|
| Auth | Partial | Covered | JWT + register; not OIDC/SSO |
| RBAC | Partial | Covered | IAM UI + guards; not exhaustive ABAC |
| Audit baseline | Partial | Covered | List + interceptor; not export/retention to spec |
| Tenant isolation | Partial | Covered | Tenant query + checks; no formal security audit |
| Stable local runbook | Done | Covered | README + Docker + seed |
| Global API errors | Partial | Covered | Filter + UI error helper |

#### Phase 1 — Core CMS + pipeline

| Item | SRS | Repo | Notes |
|------|-----|------|--------|
| Content CRUD | Partial | Covered | Strict API on key flows |
| Season / episode | Partial | Covered | APIs + episode manager |
| Ingest / transcode / QC | Partial | Covered | Modeled + APIs; no production SLOs / workers |
| Publish readiness gate | Partial | Covered | API-enforced before Published |
| India classification gate | Partial | Covered | API + UI for India regions |
| Collections / rails | Partial | Covered (core) | App rails; not full algorithmic merchandising |
| Rights windows | Partial | Covered (core) | CRUD + CSV import |

#### Phase 2 and beyond (same repo)

| Item | SRS | Repo | Notes |
|------|-----|------|--------|
| Distribution + live/FAST | Partial | Partial | Geo/DRM/live channels/catch-up CRUD + more |
| Monetization | Partial | Partial | Many CRUD surfaces; not billing runtime |
| Platform webhooks | Partial | Covered | CRUD + test hook |
| Insights (revenue) | Partial | Partial | API list + client CSV |
| Phases 3–7 | Not at SRS depth | UI shells | Discovery, bundles, taxonomy, localization, AI ops, etc. — many actions disabled or empty until backends exist |

### 2.4 Known gaps **inside this repo** (prototype backlog)

Tracked in **[`docs/PRODUCT_AUDIT.md`](PRODUCT_AUDIT.md)**. Summary:

- **P0:** `planId` FK for entitlement rules (playback preview **does** evaluate entitlements when tier/plan set).  
- **P1:** Tier D stub pages, illustrative KPIs on remaining surfaces, nav/router alignment.  
- **Removed (2026-05-21):** mock Short-Form Studio, Creator Dashboard, Gamification, White Label pages — legacy URLs redirect (see PRODUCT_AUDIT §6).  
- **Client permissions:** JWT does not expose permission arrays to the UI.  
- **Build:** large JS chunk warning — optional code-splitting.

---

## 3) How this relates to the README

The [README](../README.md) describes how to run **this repository**. Section **1** of this document is **SRS program scope** (what a full product build still owes). Section **2** is **this repo’s** honest status and backlog.
