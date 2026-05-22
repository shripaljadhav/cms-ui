# Demo flow — end-to-end audit

**Audited:** 2026-05-21 (revalidated 2026-05-21; live stack: UI `http://127.0.0.1:5173`, API `http://127.0.0.1:4000`).

**Legend**

| Status | Meaning |
|--------|---------|
| **OK** | Primary CTAs call real APIs and persist data |
| **Partial** | Works with documented limits or cosmetic-only UI |
| **Gap** | Missing capability operators expect |
| **Cosmetic** | Static copy; does not block demo |

---

## Executive summary

| Verdict | Detail |
|---------|--------|
| **Demo path is demonstrable** | All 16 checklist routes (15 product + QA hub) have wired flows against Nest + Prisma |
| **Industry-complete playback** | **OK for demo** — playback preview includes geo, rights, **entitlement matrix**, parental, DRM, CDN |
| **Demo-only nav** | Correct when checkbox is on; deep links to title/processing/episodes still allowed |
| **Fixed in this audit** | Dashboard quick actions filtered in demo mode; Revenue “Schedule report” hidden in studio UI; Topbar bell → moderation in demo mode |

Before a live call: `docker compose up` and start the API + Vite UI; confirm `/health` returns 200.

---

## Step-by-step audit

### 1. Dashboard (`/dashboard`) — **OK** (quick actions **Partial** → fixed for demo mode)

| Area | Status | Notes |
|------|--------|-------|
| KPIs (catalog, published, active, pipeline) | OK | `listContent` + `/api/pipeline/jobs` |
| Pipeline table links | OK | → `/content/:id/processing`, live event when `live_vod` |
| Recent catalog | OK | → title detail |
| Revenue snippet | Partial | `/api/insights/revenue-breakdown`; may be empty if ClickHouse unhealthy |
| Health chip | OK | `/health` |
| Quick actions (studio + demo on) | OK | Only demo checklist paths (Create, Ingest, Rights, Moderation) |
| Quick actions (full menu) | Partial | Includes Live events, QoE, Feature flags (outside 15-step list) |

---

### 2. Create title (`/content/create`) — **OK**

| CTA / field | Status | API |
|-------------|--------|-----|
| Metadata wizard (title, type, genre, region, monetization, …) | OK | `createContent` |
| Upload source video | OK | `uploadContentSource` → pipeline jobs |
| Skip upload | OK | Advances wizard |
| Artwork upload | OK | `uploadContentImageAsset` |
| Pipeline jobs panel + retry | OK | `listPipelineJobs`, `retryPipelineJob` |
| Finish → open title | OK | Navigates to `/content/:id` |

---

### 3. Content library + title detail — **OK** / **Partial**

#### Library (`/content`)

| CTA / field | Status | API |
|-------------|--------|-----|
| Search / filters | OK | `listContent` query params |
| Bulk publish / unpublish | OK | `bulkUpdatePublishingStatus` |
| Export CSV | OK | Client-side from loaded rows |
| Preview video | Partial | Presigned URL when source exists |
| Open / Edit / Processing | OK | Navigation |
| Segment chips (Premium, UGC, …) | Partial | Filter param; depends on backend tagging |

#### Title detail (`/content/:id`)

| CTA / field | Status | API |
|-------------|--------|-----|
| Save metadata | OK | `updateContentById` |
| Upload source / poster / thumbnail / banner | OK | Upload APIs |
| Publish to catalog | OK | `updateContentById` + India classification when region IN |
| Playback decision preview | OK | `fetchPlaybackDecision` — geo, rights, entitlements, parental, DRM, CDN |
| Plan + tier in preview | OK | Subscriber + plan name matches entitlement matrix |
| Ad scenario + creative bindings | OK | Saved on content; ad policy fetch after save |
| CDN override | OK | `updateContentById` + refresh preview |
| Classification (India) | OK | `upsertContentClassification` |
| Pipeline retry (all / one) | OK | `retryFailedPipelineJobsForContent`, `retryPipelineJob` |
| Link to subscriptions | OK | Navigation only |

#### Episodes (`/content/:id/episodes`) — **OK** (series only)

| CTA | Status | API |
|-----|--------|-----|
| Add season / episode | OK | Content episodes API |
| Episode status bump | OK | Patch episode |

#### Processing (`/content/:id/processing`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| Refresh jobs | OK | `listPipelineJobs` |
| Retry failed | OK | Retry APIs |
| Per-job retry | OK | `retryPipelineJob` |

---

### 4. Rights & windows (`/catalog/rights`) — **OK**

| CTA / field | Status | API |
|-------------|--------|-----|
| List windows | OK | `listRightsWindows` |
| Add window | OK | `createRightsWindow` |
| Edit window | OK | `updateRightsWindow` |
| CSV import | OK | `importRightsWindowsCsv` |
| Delete window | OK | `DELETE /api/rights-windows/:id` + table action |

---

### 5. Pipeline jobs (`/pipeline/ingest`) — **OK** (read-mostly)

| CTA | Status | API |
|-----|--------|-----|
| Job list | OK | `listPipelineJobs` |
| Open processing | OK | Link |
| Live event link | OK | When job type `live_vod` |
| Queue job | OK | **Queue job** form → `POST /api/pipeline/content/:id/jobs` |

---

### 6. App rails (`/collections`) — **OK**

| CTA / field | Status | API |
|-------------|--------|-----|
| Create rail | OK | Collections API |
| Edit metadata (name, type, region, …) | OK | Patch collection |
| Add / remove VOD items | OK | Item APIs |
| Reorder VOD items | OK | Reorder endpoints |
| Bulk add by content IDs | OK | Bulk APIs |
| Live channel slots | OK | Channel item APIs when rail type live/mixed |
| Duplicate rail | OK | Duplicate endpoint |
| Delete entire rail | OK | **Delete rail** in quick actions → `DELETE /api/collections/:id` |

---

### 7. Geo policy (`/distribution/geo`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| List / create / edit / delete | OK | `distributionApi` geo CRUD |

---

### 8. DRM policies (`/distribution/drm`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| List / create / edit / delete | OK | `distributionApi` DRM CRUD |

---

### 9. Live & EPG (`/distribution/live`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| List channels | OK | Live channels API |
| Create / edit / delete channel | OK | CRUD |
| Link to collections | Partial | Operator must add channel IDs on live/mixed rails manually |

*Live events list/detail are not in the 15-step sidebar but are reachable from pipeline rows — those pages are API-backed.*

---

### 10. Subscriptions (`/subscriptions`) — **OK** / **Partial**

| CTA / field | Status | API |
|-------------|--------|-----|
| Plan create / edit / delete | OK | `monetizationApi` plans |
| Entitlement rules (multiple per plan) | OK | CRUD; plan name binding |
| Duplicate plan+region guard | OK | Client validation |
| Payment rails CRUD | OK | Rails API |
| Dropdowns (region, quality, device, …) | OK | `monetizationFormOptions` |
| Entitlements affect playback preview | OK | Evaluated when tier/plan set in preview |

---

### 11. Ad configuration (`/ads`) — **OK**

| Section | Status | API |
|---------|--------|-----|
| Scenarios CRUD | OK | Ads scenarios |
| Targeting keys CRUD | OK | Targeting keys |
| Genre blacklist CRUD | OK | Genre blacklist |
| Creative upload / delete | OK | Upload + delete |

---

### 12. Moderation (`/moderation`) — **OK** / **Cosmetic**

| CTA | Status | API |
|-----|--------|-----|
| Queue load | OK | `GET /api/moderation/queue` |
| Select case + approve / reject / review / escalate | OK | `PATCH` case status |
| Bulk approve / reject pending | OK | Parallel patches |
| New case | OK | `POST` with optional `contentId` |
| Export queue JSON | OK | Client download |
| Open review workspace | OK | Scroll to table |
| Policy coverage cards | OK | Studio: short copy; legacy: policy areas note |
| Recent decisions sidebar | OK | From loaded queue (resolved statuses) |
| Queue pressure KPI | OK | Derived from pending count |

---

### 13. Users (`/users`) — **OK** / **Partial**

| CTA | Status | API |
|-----|--------|-----|
| List memberships | OK | `listIamUsers` |
| Invite user + role | OK | `inviteUser` |
| Edit role on existing user | OK | Inline role dropdown → `PATCH /api/iam/users/:id` |
| Deactivate / reactivate | OK | Row actions → `DELETE` (suspend) / `PATCH` status active |

---

### 14. Organizations (`/platform/tenants`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| List / create tenant | OK | Platform tenants API |
| Branding / quota patch | OK | PATCH tenant + quota |
| Domains add / update / delete | OK | Domain APIs |
| Secrets add / delete | OK | Secrets APIs |

---

### 15. Revenue export (`/insights/revenue`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| Load breakdown table | OK | `/api/insights/revenue-breakdown` |
| Download CSV | OK | Client-side from loaded rows |
| Schedule report (studio UI) | Hidden | Was routing to Analytics (off-demo); use full menu for scheduled reports |

---

### 16. QA Automation (`/operations/qa`) — **OK**

| CTA | Status | API |
|-----|--------|-----|
| Load test catalog | OK | `GET /api/qa/catalog` |
| Run all E2E / smoke | OK | `POST /api/qa/runs` → Playwright |
| Latest run results | OK | `GET /api/qa/runs/latest` |
| Save correction notes | OK | `PATCH /api/qa/test-cases/:id` |
| Download catalog CSV | OK | Client-side from catalog |

---

## Cross-cutting demo UX

| Item | Status |
|------|--------|
| Demo flow only checkbox | OK |
| Sidebar demo toggle (checkbox only) | OK |
| Off-demo route banner | OK |
| Topbar search → collections | OK (demo step 6) |
| Topbar bell in demo mode | OK → moderation |
| Login | OK | JWT + tenant |

---

## Recommended demo narrative (honest)

1. **Playback preview**: use **subscriber** tier + a **plan** that has an entitlement row for the preview country.
2. **Rights**: delete is available when a window should be removed entirely.
3. **Pipeline**: real job rows and retry; clarify workers are prototype-grade.
4. **Moderation**: ignore static “Recent decisions” cards; use queue + actions only.
5. **Users**: demo invite; in-row role change and deactivate/reactivate work on the roster.
6. **QA hub**: run E2E from Operations → QA Automation to show 88 automated cases green.
7. Start API before the call; verify one title has source uploaded for preview/video.

---

## Related

- [`DEMO_FLOW.md`](DEMO_FLOW.md) — call script
- [`PRODUCT_AUDIT.md`](PRODUCT_AUDIT.md) — backlog (entitlements in playback = P0)
