# OTT CMS — Platform Overview

## Program scope

**OTT CMS** is the operator control plane for a streaming service: catalog and rights, monetization, app merchandising, distribution policy, and playback validation before consumer applications go live.

**Delivered capabilities**

| Area | Capability |
|------|------------|
| Catalog | Title lifecycle, publish controls, regional metadata, series and episodes |
| Processing | Ingest, transcode, and packaging workflow with operational job tracking |
| Rights | License windows by region and period |
| Monetization | Subscription packs, entitlements, coupons, tax configuration, advertising policy |
| Merchandising | Home and live rails for consumer app surfaces |
| Distribution | Geo and VPN policy, DRM profiles, live channels, server-side ad insertion configuration |
| Playback | Policy preview combining rights, entitlements, protection, and ad rules |
| Operations | User and role management, moderation queue, multi-tenant administration |
| Insights | Revenue reporting when analytics data is available |

**Program boundaries:** Enterprise SSO, full media-farm scale-out, and live payment capture are on the product roadmap, not part of this delivery milestone.

---

## Architecture

```mermaid
flowchart TB
  subgraph Operators
    UI[Operator web application]
  end

  subgraph Control_plane
    API[Business API and security layer]
    WK[Media workflow worker]
  end

  subgraph Data_platform
    DB[(Relational database)]
    OBJ[(Object storage)]
    CACHE[(Cache)]
    ANALYTICS[(Analytics store)]
    WORKFLOW[(Workflow engine)]
    EVENTS[(Event streaming)]
    SEARCH[(Search index)]
  end

  UI --> API
  API --> WK
  API --> DB
  API --> OBJ
  API --> CACHE
  API --> ANALYTICS
  API --> WORKFLOW
  API --> EVENTS
  API --> SEARCH
  WK --> DB
  WK --> OBJ
```

Operators work in the web application. The API enforces tenant isolation, roles, and business rules. Media jobs and policies are stored in the database; video and creative assets sit in object storage. Optional platform services support analytics, orchestration, search, and events as the deployment matures.

---

## Technology foundation

| Layer | Technology | Role |
|-------|------------|------|
| Operator interface | React | Web application for all CMS functions |
| Business services | NestJS, TypeScript | APIs, authorization, business logic |
| Data | PostgreSQL, Prisma | Persistent catalog, policies, and configuration |
| Security | JWT, role-based access | Authentication and permission checks |
| Media storage | S3-compatible object storage | Source files, renditions, ad creatives |
| Analytics | ClickHouse | Playback and revenue aggregates |
| Orchestration | Temporal | Long-running media workflows |
| Quality assurance | Playwright | Automated regression of critical journeys |

---

## Platform services

| Service | Use |
|---------|-----|
| PostgreSQL | Catalog, tenants, users, policies, jobs, audit |
| Redis | Caching and real-time fan-out |
| Object storage | Mezzanine video, images, promotional ad files |
| ClickHouse | Revenue and quality-of-experience reporting |
| Temporal | Pipeline orchestration across ingest and package |
| Kafka | Domain events between CMS and downstream systems |
| OpenSearch | Catalog search and discovery (as deployed) |

---

## External integrations

| Integration | Use |
|-------------|-----|
| Cloud object storage | Production media and asset delivery |
| CDN | Playback delivery and failover |
| Google Ad Manager / SSAI partners | Advertising and server-side ad insertion |
| Stripe, Razorpay | Subscriptions and payments |
| Widevine, FairPlay, PlayReady | Content protection via DRM license services |
| Identity provider (roadmap) | Enterprise SSO and directory sync |
| Observability (CloudWatch, Datadog, etc.) | Operations monitoring |

The CMS stores configuration and metadata for these integrations; runtime wiring depends on the deployment environment.

---

## Functional scope — Content and processing

| Module | Description |
|--------|-------------|
| Dashboard | Operational view of catalog volume and processing activity |
| Content library | Search, filter, and manage titles |
| Title onboarding | Guided setup: metadata, media upload, advertising, processing |
| Title management | Edit, publish, playback policy check, processing status |
| Rights and windows | Regional and date-based availability |
| Pipeline | Track ingest, transcode, and packaging jobs |

---

## Functional scope — Monetization and distribution

| Module | Description |
|--------|-------------|
| Product catalogue | Subscription and access packs; what subscribers are entitled to watch |
| App rails | Curated rows on home, live, and mixed surfaces in consumer apps |
| Advertising | Tenant ad policy, scenarios, creatives, targeting, genre restrictions |
| Geo policy | Country and VPN rules applied at playback |
| DRM | Protection profiles attached to playback |
| Live and EPG | Linear channels and electronic program guide data |

---

## Functional scope — Governance and insights

| Module | Description |
|--------|-------------|
| Moderation | Trust and safety case queue |
| Users | Operator accounts and roles |
| Organizations | Multi-tenant branding and domains |
| Revenue | Export of revenue metrics when analytics data is present |

Additional configuration areas in the product: coupons, tax, FAST channels, SSAI properties, webhooks, and partner integrations.

---

## Delivery status

| Area | Status |
|------|--------|
| Catalog, publish gates, rights | Operational |
| Product packs, rails, playback preview | Operational |
| Advertising policy and ad break planning | Operational |
| Geo, DRM, live channels | Operational |
| Pipeline | Workflow model operational; media processing scale depends on deployment |
| Revenue insights | Requires analytics data ingestion |
| Enterprise SSO / SCIM | Roadmap |
| Automated moderation blocking publish | Roadmap |
