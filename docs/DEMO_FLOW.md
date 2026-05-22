# Demo flow — end-to-end operator path

Use this script on a **demo call** when you want to show only modules that have a working path through the stack (UI → API → Postgres). Toggle behavior is built into the product sidebar.

**Industry alignment (reference CMS, not a UI copy):** see [`OPERATOR_FLOW.md`](OPERATOR_FLOW.md).

---

## Before the call

| Item | Value |
|------|--------|
| UI | `http://127.0.0.1:5173` (or your deployed URL) |
| Login | `admin@demo.local` / `admin123` |
| Tenant | `demo` |
| Stack | `docker compose up` (API + Postgres + optional ClickHouse) |

1. Log in and confirm the studio sidebar is visible (`PRODUCT_UI` mode).
2. At the bottom of the sidebar, check **Demo flow only** to show only E2E modules in the menu.
3. Leave the box **unchecked** if you need to show partial/stub screens (Analytics, QoE, Localization, Integrations, etc.).

Preference is stored in `localStorage` (`ott-cms-demo-flow-only`) so it survives refresh.

---

## Sidebar toggle

| Checkbox | Sidebar | Topbar |
|----------|---------|--------|
| **Checked** — Demo flow only | Only E2E modules in the sidebar (+ current title context) | Amber banner if you deep-link to a non-demo route |
| **Unchecked** | Full product nav from `productNav.js` | No demo banner |

Implementation: `src/config/demoFlow.js`, `src/context/DemoFlowContext.jsx`, `src/components/common/Sidebar.jsx`.

---

## Recommended demo sequence (≈30–40 min)

Order matches **publish → entitlements → merchandising → distribution → playback**.

### 1. Dashboard (`/dashboard`)

- KPIs from live APIs (catalog counts, pipeline queue; revenue empty without ClickHouse).
- Pipeline table and recent catalog — no fabricated title revenue rankings.

### 2. Create title (`/content/create`)

- Basics → source (mezzanine) → **Ads** (AVOD/Hybrid) → processing → done.
- Say: ads bind to the title here; tenant library also on `/ads`.

### 3. Content library (`/content` → title detail)

- Open a title; **publish** when metadata + India gates pass.
- **Playback decision preview** — geo, rights, DRM, plan + entitlements.
- **Processing** tab for jobs / retry.

### 4. Rights & windows (`/catalog/rights`)

- License window per title or tenant; CSV import optional.

### 5. Pipeline jobs (`/pipeline/ingest`)

- Tenant job queue; drill into `/content/:id/processing`.

### 6. Product catalogue (`/product-catalogue`)

- Create/publish a **pack**; add content / live / partner entitlements.
- **Before rails:** explain who can watch (SVOD pack) before what appears on HOME.

### 7. App rails (`/collections`)

- `surface` = app page (home, live, …); `railKind` = VOD / live / mixed.
- **Live/active** rails only accept **published** titles and **active** channels (API enforced).
- `clientKey` + `appMetadata` for hero layout, pack targeting, schedule (JSON).

### 8. Geo policy (`/distribution/geo`)

- Region / VPN rules for playback evaluation.

### 9. DRM policies (`/distribution/drm`)

- Protection profiles for playback preview.

### 10. Live & EPG (`/distribution/live`)

- Create channels; add them to **live** or **mixed** rails in step 7.

### 11. Advertising (`/ads`)

- Tenant ad policy, scenarios, creatives, targeting keys, genre blacklist; binds to AVOD titles in create wizard and title detail.

### 12. Moderation (`/moderation`)

- Queue workflow (does not block publish in this build — say once if asked).

### 13. Users (`/users`)

- Invite + role.

### 14. Organizations (`/platform/tenants`)

- Tenant branding / domains.

### 15. Revenue export (`/insights/revenue`)

- CSV when ClickHouse has events; otherwise empty state.

---

## What is hidden in demo-only mode

Examples: Notifications, Taxonomy, Localization, Transcode/QC/Storage-only nav, Catch-up, CDN, Live events list, Coupons/Tax/FAST/SSAI, Analytics, QoE, Roles, Audit log, Approvals, Regional compliance, Integrations, Partners.

---

## Honest caveats (say once if asked)

1. **Playback preview** needs **subscriber** tier + a **plan** matching entitlement rows (or AVOD free path).
2. **Rails** do not replace entitlements — apps should filter rails by pack metadata + playback API.
3. **Pipeline workers** are simulated job rows — not a full transcoder farm.
4. **Enterprise SRS** (SSO, multi-region DR, etc.) — see `docs/IMPLEMENTATION_STATUS.md`.

---

## Related docs

- [`docs/OPERATOR_FLOW.md`](OPERATOR_FLOW.md) — reference CMS concept map
- [`docs/QA_AUTOMATION.md`](QA_AUTOMATION.md) — Playwright; `npm run test:e2e:journeys`
- [`docs/DEMO_FLOW_AUDIT.md`](DEMO_FLOW_AUDIT.md) — per-screen CTA audit
- [`docs/PRODUCT_AUDIT.md`](PRODUCT_AUDIT.md) — backlog
