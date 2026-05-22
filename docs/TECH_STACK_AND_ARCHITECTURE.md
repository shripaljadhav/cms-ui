# OTT CMS — Tech stack, architecture & third-party services

One-page reference for the OTT CMS platform: application stack, how components connect, and which third-party services are used for local development versus production.

> **For developers:** PDF version is `docs/TECH_STACK_AND_ARCHITECTURE.pdf` (regenerate with `npm run docs:tech-stack-pdf`).

---

## 1. Tech stack

| Layer | Technology | Role |
|--------|------------|------|
| **UI** | React 18, React Router 7 | SPA control-plane (catalog, pipeline, monetization, ops, compliance, etc.) |
| **UI build** | Vite 5 | Dev server, HMR, production bundle |
| **API** | NestJS 11 (Node.js, TypeScript) | REST control-plane API, guards (JWT, tenant, RBAC), Swagger |
| **ORM / DB access** | Prisma 6 | Schema, migrations, Postgres access |
| **Primary database** | PostgreSQL 16 | Transactional data (tenants, users, content, jobs, policies, audit, …) |
| **Auth** | JWT (Passport JWT), bcrypt | Email + password login; `Authorization: Bearer` on API calls |
| **Realtime (optional)** | Socket.IO (Nest gateway) | Pipeline / ops progress to UI (where enabled) |
| **Workflows (optional)** | Temporal SDK | Long-running pipeline activities (worker process) |
| **Object storage API** | AWS SDK for JavaScript (S3-compatible) | Uploads, presigned URLs, mezzanine/rendition paths |
| **Analytics query (optional)** | ClickHouse client | QoE / revenue-style OLAP queries when configured |
| **Validation** | Zod | Request DTO validation (e.g. auth, env) |
| **Testing (backend)** | Jest, Supertest | Unit / API tests |
| **Containers** | Docker Compose | Local Postgres, Redis, MinIO, and optional full profile services |

**Languages:** TypeScript (backend), JavaScript/JSX (frontend).

---

## 2. Architecture diagram

High-level view of the **control plane** in this repo (browser → API → data stores). Media **workers** and event consumers are separate processes where wired.

```mermaid
flowchart TB
  subgraph Client
    UI[React CMS UI<br/>Vite · port 5173]
  end

  subgraph App["Application (Node.js)"]
    API[NestJS API<br/>port 4000]
    WK[Pipeline worker<br/>optional]
    WS[WebSocket gateway<br/>Socket.IO]
  end

  UI -->|REST /api/*<br/>JWT + x-tenant-key| API
  UI -->|WebSocket| WS
  WS --> API
  API --> WK

  subgraph Data["Data & platform services"]
    PG[(PostgreSQL<br/>control-plane DB)]
    S3[(Object storage<br/>S3-compatible)]
    CH[(ClickHouse<br/>analytics)]
    RD[(Redis<br/>cache / pub-sub)]
    TMP[(Temporal<br/>workflows)]
    KFK[(Kafka / Redpanda<br/>events)]
    OS[(OpenSearch<br/>search)]
  end

  API --> PG
  API --> S3
  API --> CH
  API --> RD
  API --> TMP
  API --> KFK
  API --> OS
  WK --> PG
  WK --> S3
  WK --> TMP
```

**Request path (typical):**

1. User signs in at `/login` → `POST /api/auth/login` → JWT stored in browser (`localStorage` or `sessionStorage`).
2. Protected routes use `RequireAuth`; each API call sends `Authorization: Bearer <token>` and `x-tenant-key`.
3. Nest validates JWT, tenant membership, and RBAC permissions before handlers run.
4. Content uploads and assets go to **S3-compatible storage**; metadata and jobs live in **Postgres**.

### 2.1 Local vs production (deployment view)

```mermaid
flowchart LR
  subgraph Local["Local development"]
    L_UI[React UI<br/>127.0.0.1:5173]
    L_API[Nest API<br/>127.0.0.1:4000]
    L_PG[(Postgres Docker<br/>:5433)]
    L_S3[(MinIO Docker<br/>:9000)]
    L_RD[(Redis Docker)]
    L_UI --> L_API --> L_PG
    L_API --> L_S3
    L_API --> L_RD
  end

  subgraph Prod["Production target"]
    P_CDN[CDN + static UI]
    P_ALB[Load balancer]
    P_API[Nest on ECS/EKS]
    P_RDS[(RDS / Aurora)]
    P_S3[(Amazon S3)]
    P_CACHE[(ElastiCache)]
    P_CDN --> P_ALB --> P_API --> P_RDS
    P_API --> P_S3
    P_API --> P_CACHE
  end

  Local -.->|same app roles| Prod
```

---

## 3. Third-party & infrastructure — local development

What you run on a laptop for day-to-day CMS work.

| Service | Local implementation | Default port | Used for |
|---------|----------------------|--------------|----------|
| **PostgreSQL** | Docker: `postgres:16-alpine` | `5433` | All CMS transactional data (Prisma) |
| **Redis** | Docker: `redis:7-alpine` | `6379` | Caching / realtime fan-out (as modules adopt it) |
| **Object storage** | Docker: **MinIO** (`--profile full`) | `9000` API, `9001` console | Uploads; S3 API compatible (`S3_*` in `backend/.env`) |
| **ClickHouse** | Docker **or** ClickHouse Cloud URL in `.env` | `8123` (local) | Insights / QoE aggregates when enabled |
| **Temporal** | Docker **or** Temporal Cloud in `.env` | `7233` (local), UI `8088` | Pipeline workflow orchestration |
| **Kafka** | Docker: **Redpanda** (`--profile full`) | `9092` | Domain events (target / partial) |
| **OpenSearch** | Docker (`--profile full`) | `9200` | Catalog search (target / partial) |

**Start commands (summary):**

```bash
docker compose up -d                    # Postgres + Redis (minimum)
docker compose --profile full up -d     # + MinIO, Kafka, OpenSearch, ClickHouse, Temporal
cd backend && npm run db:push && npm run db:seed && npm run start:dev
npm run dev                             # UI at http://127.0.0.1:5173
```

**Local-only / dev integrations (configured in seed or UI, not full production wiring):**

| Integration | Local stance |
|-------------|----------------|
| **Email/password auth** | Real (Postgres + bcrypt + JWT) |
| **Stripe / Razorpay** | Recorded as payment *rails* in DB/UI; no live payment API required for CMS login |
| **Google Ad Manager (GAM)** | SSAI / ad config metadata in DB |
| **DRM (Widevine / FairPlay / PlayReady)** | Policy rows in DB; no license server in local stack |
| **Gracenote / Braze / Zendesk** | Integration hub metadata (adapters catalog) |

---

## 4. Third-party & infrastructure — production (target)

Recommended managed equivalents when moving off a single machine. Exact vendors can vary by region and contract; this matches the SRS architecture ([`docs/srs/03-system-overview-architecture.md`](srs/03-system-overview-architecture.md)).

| Capability | Production target | Notes |
|------------|-------------------|--------|
| **CMS UI hosting** | CDN + static host (e.g. **Amazon S3 + CloudFront**, or Vercel/Netlify) | Built with `npm run build`; set `VITE_API_BASE_URL` to API origin if not same-origin |
| **API runtime** | **Amazon ECS/Fargate**, **EKS**, or **Elastic Beanstalk** | NestJS container; horizontal scale behind ALB |
| **PostgreSQL** | **Amazon RDS** or **Aurora PostgreSQL** | Multi-AZ, backups, `DATABASE_URL` via secrets manager |
| **Object storage** | **Amazon S3** (+ lifecycle to IA/Glacier) | Replace MinIO; IAM roles for API/workers |
| **Redis** | **Amazon ElastiCache (Redis)** | Sessions, WS pub/sub, rate limits |
| **Workflows** | **Temporal Cloud** or self-hosted Temporal on EKS | Pipeline ingest → transcode → package → publish |
| **Media workers** | **ECS/EKS**, **AWS Batch**, or GPU **EC2** | Temporal activities; not on API pods |
| **Event bus** | **Amazon MSK** (Kafka) | Content published, job completed, entitlement changed |
| **Search** | **Amazon OpenSearch Service** | Faceted catalog search |
| **Analytics / QoE** | **ClickHouse Cloud** or **Redshift** + **S3 data lake** | High-volume playback and revenue rollups |
| **Secrets** | **AWS Secrets Manager** / **Parameter Store** | `JWT_SECRET` (≥32 chars), DB URL, S3 keys, Temporal API key |
| **Identity (future SRS)** | **OIDC / SSO** (Okta, Azure AD, Cognito) | Today: email/password JWT; prod should add SSO/SCIM per SRS |
| **Billing** | **Stripe**, **Razorpay** (or regional PSP) | Subscriptions, TVOD, tax/invoicing integrations |
| **Ads** | **Google Ad Manager**, SSAI partners | AVOD/FAST ad decisioning |
| **DRM** | **Google Widevine**, **Apple FairPlay**, **Microsoft PlayReady** via commercial DRM / packager (e.g. Axinom, Irdeto, EZDRM) | License URLs tied to entitlements |
| **CDN / playback** | **CloudFront**, **Akamai**, **Fastly**, etc. | Origin from packaged manifests; multi-CDN policies in CMS |
| **Observability** | **CloudWatch**, **Datadog**, or **Grafana stack** | Logs, metrics, traces; correlation IDs from API |
| **CI/CD** | **GitHub Actions** (see `.github/workflows/`) | Build, test, deploy pipelines |

**Production security checklist (minimum):**

- Strong `JWT_SECRET` and rotation; HTTPS everywhere.
- Tenant isolation enforced on every query (`x-tenant-key` + membership).
- No MinIO/root credentials in repos; use IAM and secrets manager.
- Swagger off in production unless explicitly enabled (`SWAGGER_ENABLED=1`).

---

## 5. Quick reference — URLs (local)

| What | URL |
|------|-----|
| CMS UI | http://127.0.0.1:5173 |
| Login | http://127.0.0.1:5173/login |
| API | http://127.0.0.1:4000 |
| API health | http://127.0.0.1:4000/health |
| MinIO console | http://127.0.0.1:9001 |
| Temporal UI | http://127.0.0.1:8088 |

---

## Document control

| Version | Date | Audience |
|---------|------|----------|
| 1.0 | April 2026 | Client / stakeholders |

*Internal engineering references (SRS, runbooks, implementation status) are maintained separately in the project documentation repository.*
