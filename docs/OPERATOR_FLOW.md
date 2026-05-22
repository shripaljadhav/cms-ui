# Operator flow — industry model vs this CMS

Use this when reviewing screenshots from other OTT CMS products. **Do not copy their UI or brand names** — map concepts to our modules and APIs so demos stay honest and end-to-end.

---

## End goal

A viewer opens the consumer app and sees the right **page → rails → titles/channels**, can **play** only when **rights + geo + DRM + plan entitlements** allow, and **ads** run on AVOD where configured.

```text
Catalog (create → ingest → publish)
  → Rights windows
  → Product packs + entitlements
  → App rails (collections) on surfaces (home, live, …)
  → Geo / DRM / CDN
  → Playback decision (+ ads on title)
```

---

## Concept mapping (reference CMS → this repo)

| Industry idea | Typical reference UI | Our module | How it links |
|---------------|----------------------|------------|--------------|
| **Pages** (HOME, LIVE TV, MOVIES) | Top tabs on “Pages” | `Collection.surface` | Filter rails by `home`, `live`, `genre`, `search`, etc. |
| **Rail / section** | Row on a page (Hero, Top 10, Live strip) | `Collection` | `name`, `clientKey`, `railKind`, `appMetadata` |
| **Rail type** (HB, LR, ER, SR, Genre) | Icon + type code | `railKind` + `appMetadata.layout` | `content` = editorial VOD; `live_channels` = linear; `mixed` = both; layout in JSON (`hero`, `horizontal`, …) |
| **Publish rail** | Publish / Unpublish per row | `Collection.status` | Use `draft` while building; `live` / `active` when apps should read it |
| **Pack targeting** | Pack Name dropdown | `appMetadata.productPackId` (optional) | Set after **Product catalogue** pack exists; client app filters by subscriber pack |
| **Platform** (mobile, web, TV) | MB / WB / ADTV checkboxes | `surface` + `appMetadata.platforms[]` | Surfaces `mobile` / `web`; extend metadata for TV clients |
| **Rail schedule** | Start / end datetime | `appMetadata.scheduleStart` / `scheduleEnd` | Optional ISO strings; client or edge enforces window |
| **Edit section assets** | Search titles, toggle slots | Collections detail panel | Add **published** VOD IDs or **active** live channels; reorder, per-slot `metadata` |
| **Smart rail** | Continue watching, Top 10 algo | `/personalization/rules` | Rules complement manual rails; not duplicated as fake rows |
| **Provider / partner** | Manage provider filter | Platform partners API + pack entitlements | Partners on packs; not hardcoded reference names |
| **Monetization** | SVOD / AVOD / TVOD | Title `monetization` + **Product catalogue** | Playback preview uses plan name + entitlement matrix |
| **Ads** | Pre/mid/post on asset | Create wizard + title detail + `/ads` library | Bound to title `adControls`; scenarios in Ad catalogue |

---

## Correct demo order (why it matters)

| Step | Screen | Must happen before |
|------|--------|-------------------|
| 1–5 | Dashboard → Create → Library → Rights → Pipeline | Rails need catalog IDs |
| 6 | **Product catalogue** | Entitlements before you explain “who can watch” |
| 7 | **App rails** | Published titles + packs defined; live channels from step 10 |
| 8–9 | Geo, DRM | Playback preview on title |
| 10 | Live & EPG | Live rails need channel IDs |
| 11+ | Ads, moderation, users, revenue | As needed |

Putting **rails before packs** (old order) breaks the business story: operators configure **what subscribers get** (pack), then **what they see on HOME** (rails), then verify **playback**.

---

## Business rules enforced in this repo

| Rule | Where |
|------|--------|
| Publish title requires metadata + India classification | `content.service` + publish gate |
| Only **published** titles on **live/active** VOD rails | `collections.service` `addItem` / bulk add |
| Only **active** channels on **live/active** live rails | `collections.service` `addChannelItem` |
| VOD slots blocked on live-only rails (and vice versa) | `railKind` assertions |
| Playback entitlement by plan + region | `playback-evaluation.service` |
| No fabricated revenue KPIs | Dashboard + insights empty without ClickHouse |
| No reference partner names in UI | Partners from API only |

---

## Gaps vs full enterprise CMS (honest)

| Gap | Workaround today | Target |
|-----|------------------|--------|
| No dedicated “Pages” admin with drag reorder across 21 rails | `surface` filter + manual reorder per rail | `position` on `Collection` per surface |
| Pack filter not a first-class DB field | `appMetadata.productPackId` | Optional `productPackId` FK |
| Rail schedule not in schema | `appMetadata` ISO dates | `scheduleStart` / `scheduleEnd` columns |
| Smart rails not in collections table | Recommendation rules API | Client merges rules + manual rails |
| Client app runtime not in repo | Document `clientKey` contract | BFF reads `/api/collections` |

---

## Related docs

- [`DEMO_FLOW.md`](DEMO_FLOW.md) — live demo script (15 steps)
- [`PRODUCT_AUDIT.md`](PRODUCT_AUDIT.md) — backlog
- [`IMPLEMENTATION_STATUS.md`](IMPLEMENTATION_STATUS.md) — SRS vs repo
