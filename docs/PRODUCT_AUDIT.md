# Product audit — OTT CMS control plane

**Last updated:** 2026-05-21  
**Scope:** Local control-plane app (React + Nest + Prisma + Postgres), studio / product UI mode.  
**SRS reference:** [`docs/IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md) §1 (full program scope).

This document is the **single tracked backlog** for product honesty, industry flow, and UI cleanup. Update checkboxes as work completes.

---

## How to use this doc

| Status | Meaning |
|--------|---------|
| `[x]` | Done in repo |
| `[ ]` | Not started |
| `[~]` | Partial |

---

## 1. Executive summary

| Area | Verdict |
|------|---------|
| Core operator loop (content → rights → pipeline → publish → distribution → rails) | **Directionally correct** for a prototype |
| Monetization runtime (billing, entitlements at playback) | **Partial** — entitlements evaluated in playback preview API when tier/plan set; no live billing runtime |
| Phases 3–7 (discovery UX, creator, gamification shells, etc.) | **Removed or redirected** (see §4) |
| Enterprise SRS (SSO, workers, ClickHouse, etc.) | **Out of scope** for this repo — see IMPLEMENTATION_STATUS §1 |

---

## 2. Industry flow checklist

```text
Create / ingest → Pipeline → Rights → Metadata & classification → Publish
  → Geo / DRM / CDN → App rails → Plans + entitlements → Playback
```

| Step | Industry expectation | Repo status | Track |
|------|----------------------|-------------|-------|
| Content CRUD + episodes | Required | `[x]` Wired | — |
| Pipeline jobs | Required | `[~]` API + UI; no production workers | P2 workers |
| Rights windows | Required | `[x]` CRUD + CSV | — |
| Publish + India gates | Required | `[x]` API-enforced | — |
| Geo / DRM / CDN / Live | Required | `[x]` Policy CRUD + live events | — |
| App merchandising rails | Required | `[x]` Collections; publish-gate on live rails | — |
| Packs before rails (demo order) | Required | `[x]` Demo step 6 = product catalogue, 7 = rails | — |
| Plans + payment/tax rails | Required | `[x]` CRUD | — |
| Entitlement matrix | Required | `[x]` CRUD; multiple rows per plan | — |
| Entitlements in playback decision | Required | `[x]` Plan + tier in `playback-evaluation` | — |
| Entitlement `planId` FK | Best practice | `[ ]` Name-string binding only | **P0** |
| Subscriber / QoE KPIs from warehouse | Required | `[ ]` Empty states only | P2 |
| Billing / PSP runtime | Required | `[ ]` Config records only | Program |

---

## 3. Implementation tiers (pages)

### Tier A — Real CRUD (~27 pages)

Content, Collections, Rights, Live EPG, DRM, Geo, Catch-up, Multi-CDN, Subscriptions, Ads, Coupons, Tax, FAST, SSAI, Webhooks, Tenants, Moderation, GRO, Privacy, Release calendar, Lifecycle, AI ops jobs, Approvals, etc.

### Tier B — Read-heavy / partial (~22 pages)

Dashboard, Processing, Ingest/Transcode list, Audit export, Live events list, CDN health, Analytics, Viewer profiles (create only), IAM invite, Feature flags, etc.

### Tier C — Removed (was static / fake)

| Page | Action |
|------|--------|
| Short-Form Studio | **Deleted** — route redirects to `/content/create` |
| Creator Dashboard | **Deleted** — route redirects to `/users` |
| Gamification | **Deleted** — route redirects to `/dashboard` |
| White Label | **Deleted** — route redirects to `/platform/tenants` |

### Tier D — Stub / features API (~8 pages)

Integrations, Adapters, Partners, RBAC list, Bundles, Regional compliance, QoE metrics list, etc. Keep until API lands or hide from nav.

### Discovery (`/discovery`)

**Replaced** with link-only hub (no illustrative KPIs, no sample search table). Nav: removed from product sidebar; use **Collections** + **Recommendation rules** (`/personalization/rules`).

---

## 4. Cleanup completed (2026-05-21)

- [x] Create `docs/PRODUCT_AUDIT.md` (this file)
- [x] Delete mock pages: Short-Form Studio, Creator Dashboard, Gamification, White Label
- [x] Router redirects for removed URLs (bookmarks)
- [x] Replace Discovery with minimal hub (no fake KPIs)
- [x] Product nav: Branding → Organizations; remove Discovery from sidebar
- [x] Topbar search → Collections; library shortcut → Collections
- [x] Login: hide fake metrics in product UI mode
- [x] Remove disabled CTAs: Viewer profiles “Sync billing”, Taxonomy “Merge tags”
- [x] Link from IMPLEMENTATION_STATUS to this audit
- [x] `docs/OPERATOR_FLOW.md` — industry page/rail model vs our modules (reference screenshots, not UI copy)
- [x] Demo flow order: product catalogue before app rails
- [x] Collections API: published titles / active channels required on live/active rails

---

## 5. Backlog (tracked)

### P0 — Flow correctness

- [ ] Playback evaluation: load `EntitlementRule` by tenant + plan + region (and device/tier when available)
- [ ] Add `planId` on `EntitlementRule` + migrate UI to FK dropdown
- [x] Playback preview on title: plan + country simulator including entitlements (E2E: `TC-PLAYBACK-002`, `TC-CONTENT-API-003`)

### P1 — Product UI honesty

- [ ] Global: no illustrative KPIs on any remaining page (audit QoE empty copy, Subscription revenue mix label)
- [ ] Shorten Subscription entitlement callout to one line + link (optional)
- [ ] Hide or gate Tier D routes until APIs persist data (or show empty state badge in nav)
- [ ] Align router with `productNav.js` only (remove orphan routes or add to nav)

### P2 — Depth

- [ ] JWT `/me` returns permissions → hide nav/actions by role
- [ ] Pipeline: worker-backed progress (realtime)
- [ ] Discovery/search: real query API or remove `/discovery` route entirely
- [ ] Code-splitting for large JS bundle

### P3 — Enterprise / SRS (program, not this repo alone)

- [ ] OIDC/SSO, SCIM, break-glass workflows
- [ ] Standard API envelope + idempotency
- [ ] ClickHouse / QoE warehouse integration

---

## 6. Routes reference (product nav vs router)

**In product sidebar** (`src/config/productNav.js`): Overview, Content, Catalog, Pipeline, Distribution, Monetization, Insights, Operations, Compliance, Settings.

**Routed but not in product nav** (intentional or review):

| Route | Suggestion |
|-------|------------|
| `/personalization/rules`, `/personalization/profiles` | Add to nav under Content or hide |
| `/catalog/bundles`, `/catalog/lifecycle` | Hide until features API has data |
| `/platform/*` extras (system-health, break-glass, global-audit, adapters) | Settings submenu or admin-only |
| `/ai/ops`, `/accessibility` | Hide until promoted |

**Redirects (legacy bookmarks):**

| Old path | Redirect |
|----------|----------|
| `/white-label` | `/platform/tenants` |
| `/short-form` | `/content/create` |
| `/creator-dashboard` | `/users` |
| `/gamification` | `/dashboard` |

---

## 7. Monetization & entitlements (operator guide)

1. **Plan catalog** — what you sell (price, quality, marketing access text).
2. **Entitlement matrix** — one or **many rows per plan** (e.g. Premium · India, Premium · EU). Plan name must match catalog (until `planId` FK exists).
3. **Geo + rights** on each title — playback uses these today.
4. **Entitlements** — matrix rows are applied in playback preview when you set subscriber tier + plan name (region/device matching).

---

## 9. Demo flow mode

| Item | Status |
|------|--------|
| Sidebar **Demo flow only** checkbox | `[x]` |
| Nav filtered to E2E checklist (`demoFlowSteps`) | `[x]` |
| Ordered step list in sidebar | Removed (checkbox only) |
| Topbar notice on off-demo deep links | `[x]` |
| Operator script | [`docs/DEMO_FLOW.md`](DEMO_FLOW.md) |

---

## 10. Change log

| Date | Change |
|------|--------|
| 2026-05-21 | Demo gaps: entitlements in playback, rights/collections delete, users role/deactivate, pipeline queue job, moderation queue-driven sidebar |
| 2026-05-21 | Demo flow toggle + `DEMO_FLOW.md` |
| 2026-05-21 | Initial audit; removed Tier C mock pages; Discovery hub; nav/login/CTA cleanup |
