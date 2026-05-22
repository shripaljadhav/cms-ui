[← SRS index](README.md)

## 16) Open decisions log (must close before production)

### Original open decisions

- Final SSO provider and SCIM strategy
- Approval workflow engine choice (in-house vs Temporal-native orchestration)
- Search indexing strategy (OpenSearch mapping/versioning policy)
- Data warehouse export contract and schema governance
- SLA tiers and commercial packaging cutoffs (events/minutes/assets)
- Disaster recovery RPO/RTO targets per tenant tier

### New open decisions (from modules 5.15–5.20)

**India compliance (5.15)**

- GRO case intake channel: email form only, or also embed a public-facing complaint widget? Public widget has UX/legal implications.
- Self-regulatory body integration (IAMAI/IBDF): manual case handoff vs. API integration with their systems?
- Content classification: self-classification only, or integrate a third-party rating advisory service for sensitive content?

**Accessibility (5.16)**

- Caption QA vendor strategy: build in-house automated QA or integrate a vendor (3Play Media, Verbit, Sonix)?
- ISL video support model: ingest only (store and serve), or build an editor/synchronization tool?
- MIB 2026 compliance deadline: 36 months from Feb 2026 = Feb 2029. Phase-in plan for existing published content vs. new uploads only?
- CEA-608 vs. CEA-708: which standard to support natively; CEA-708 is required for US cable-origin content.

**Content lifecycle (5.17)**

- Windowing chain trigger precision: fire within 5 minutes of window boundary (cron-based) or real-time event-driven (Kafka)?
- Auto-archive storage target: tenant-configurable (any S3-compatible tier) or fixed to platform-managed cold tier?
- Conflict detection scope: detect conflicts only within tenant, or also warn against EPG/partner feed conflicts?

**Partner & syndication (5.18)**

- Partner self-service portal: separate subdomain/app, or embedded iframe within the CMS with scope restriction?
- Revenue share reconciliation: does this module generate invoices, or does it export data to an external billing system?
- Feed format priority: which formats to support at launch (RSS, JSON, XML); MRSS for video feeds?

**Multi-CDN (5.19)**

- CDN provider integrations at launch: which 2–3 providers to certify first (Akamai, Cloudflare, AWS CloudFront)?
- AI-driven traffic steering: rule-based engine (in-house) or integrate a third-party DNS/anycast steering service (NS1, Cedexis/Conviva)?
- Cost data source: pull from CDN provider billing APIs (requires credentials/permissions) or manually input cost tiers?

**Live event operations (5.20)**

- Live chat moderation: build in-house or integrate a vendor (Cometchat, Stream, Agora)?
- Multi-output social simulcast: which platforms to support (YouTube Live, Facebook Live, X/Twitter)? OAuth scope and streaming key management model?
- Post-event VOD conversion trigger: automatic always, or operator-confirmed to allow for highlight editing before VOD publication?


