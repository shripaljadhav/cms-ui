[← SRS index](README.md)

## 13) Module-to-API ownership map

This map defines implementation ownership and prevents overlap.

- **Auth/IAM team**
  - `/api/auth/`*, `/api/iam/`*, `/api/approvals/*`, `/api/audit/*`
- **Catalog team**
  - `/api/content/`*, `/api/catalog/`*, `/api/rights/*`, `/api/search/*`, `/api/creator/*`
- **Pipeline team**
  - `/api/uploads/`*, `/api/pipeline/`*, `/api/storage/*`
- **Distribution team**
  - `/api/distribution/`*, `/api/live/`*
- **Monetization team**
  - `/api/monetization/`*, `/api/ads/`*, `/api/tax/*`
- **Insights team**
  - `/api/insights/`*, `/api/reports/`*, `/api/analytics/*`
- **Platform team**
  - `/api/platform/`*, `/api/webhooks/`*, `/api/integrations/*`, `/api/flags/*`, `/api/notifications/*`
- **Personalization team**
  - `/api/personalization/`* (strategies, experiments, viewer-profiles, surfaces)
- **Engagement team**
  - `/api/engagement/`* (points-rules, badges, challenges, rewards, leaderboard, user-ledger)
- **Compliance team**
  - `/api/compliance/`* (india/gro, india/officers, india/reports, privacy, regional)
  - `/api/accessibility/`* (captions, audio-descriptions, isl-videos, policies, coverage)
- **Catalog lifecycle team**
  - `/api/catalog/calendar/`*, `/api/catalog/windowing-chains/`*, `/api/catalog/lifecycle-policies/*`
- **Partner & syndication team**
  - `/api/platform/partners/`* (profiles, feeds, agreements, delivery-log, revenue-share)
- **Delivery & CDN team**
  - `/api/distribution/cdn/`* (providers, routing-rules, failover-policy, overrides, health, cost-estimate)
  - `/api/distribution/live-events/`* (event lifecycle, metrics, incidents, vod-conversion)

Ownership rules:

- Any schema change affecting >1 domain needs an architecture review.
- Cross-domain APIs must expose a stable contract and changelog entry.
- Breaking changes require version bump (`/v2/...`) and migration plan.

---

