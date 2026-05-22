[← SRS index](README.md)

## 3) System overview (architecture & runtime)

### 3.1 High-level architecture

```mermaid
graph TD
  UI[React_CMS_UI] -->|REST| API[NestJS_ControlPlane_API]
  UI -->|WebSocket| WS[Realtime_Gateway]

  API --> PG[(Postgres)]
  API --> OS[(OpenSearch)]
  API --> CH[(ClickHouse)]
  API --> S3[(MinIO_S3)]
  API --> KFK[(Kafka)]
  API --> TMP[(Temporal)]

  TMP --> WK[Workers]
  WK --> S3
  WK --> PG
  WK --> CH
  WK --> KFK
  WS <-->|events| API
```

### 3.1.1 Runtime components — why they exist & AWS production alignment

The diagram in **§3.1** is the **target runtime** for scale: the control plane (Nest + Postgres) stays authoritative for configuration and governance; the components below handle **long-running work**, **high-volume events**, **search**, **analytics**, and **live UI updates**. Local development may run lightweight equivalents (Docker Compose, MinIO, single-node brokers); production uses managed or well-operated AWS services.

| Component | **Purpose in this platform** | **Typical AWS production mapping** | **Notes / alternatives** |
|-----------|------------------------------|-----------------------------------|----------------------------|
| **Temporal** | Durable **workflow orchestration** for media and ops pipelines: ingest → transcode → package → QC → publish; retries, timeouts, sagas, human approval steps, and visibility into long jobs without losing state if a process crashes. | **[Temporal Cloud](https://temporal.io/cloud)** (SaaS on AWS regions) **or** self-managed Temporal on **Amazon EKS** / **ECS** with RDS/Aurora for persistence. | AWS **Step Functions** can orchestrate Lambdas/ECS tasks but uses a different programming model; it is a valid alternative if the org standardizes on AWS-native orchestration only. |
| **Kafka** | **Event bus**: publish domain events (content published, job completed, entitlement changed) so multiple consumers react without tight coupling; supports replay, ordering per partition, and integration fan-out (warehouse, search index, notifications). | **[Amazon MSK](https://aws.amazon.com/msk/)** (Managed Streaming for Apache Kafka). | Alternative: **Amazon SNS + SQS** for simpler fan-out; **Kinesis Data Streams** if stream processing patterns fit better. |
| **Workers** | **Compute** that executes Temporal **activities** and heavy tasks: transcoding, packaging, thumbnail generation, manifest validation, archive to cold storage—work that must not block the API process and often needs GPUs or large CPU/memory. | **Amazon ECS on Fargate** or **EKS** (task/job queues); **AWS Batch** for batch-style media jobs; **EC2** (GPU instances) where codecs require it. | **Lambda** for short, idempotent steps only; not a full replacement for long GPU transcodes. |
| **WebSocket gateway** | **Realtime channel** from server to CMS UI: pipeline job progress, live event metrics, moderation queues, collaborative locks—reduces polling and improves ops consoles under load. | **API Gateway WebSocket APIs** fronting **Lambda** or **ECS**; **Amazon AppSync** subscriptions if GraphQL is adopted; or a dedicated WS service on **ECS/EKS** with **ElastiCache (Redis)** for pub/sub rooms. | Must align with auth (JWT validation at connect) and tenant isolation. |
| **OpenSearch** | **Full-text and faceted search** over catalog metadata, tags, rights windows, and editorial fields; powers library search and merchandising discovery at scale beyond SQL `LIKE`. | **[Amazon OpenSearch Service](https://aws.amazon.com/opensearch-service/)**. | Alternative: **Amazon CloudSearch** (legacy); some teams use **Typesense/Algolia** SaaS instead—document as an org choice. |
| **ClickHouse** | **Columnar analytics** for high-cardinality telemetry: QoE samples, CDN logs aggregates, revenue rollups, funnel queries—fast scans over billions of rows for dashboards and exports. | **ClickHouse Cloud** on AWS **or** **[Amazon Redshift](https://aws.amazon.com/redshift/)** **or** **S3 data lake + [Amazon Athena](https://aws.amazon.com/athena/)** for query-on-lake patterns. | Pick based on team skills, cost model, and whether OLAP is Redshift-first vs ClickHouse-first. |
| **Object storage (S3 in diagram)** | Mezzanines, renditions, images, sidecars, large exports—durable blob storage with lifecycle to IA/Glacier tiers. | **[Amazon S3](https://aws.amazon.com/s3/)** with **S3 Lifecycle**, **S3 Intelligent-Tiering**, optional **S3 Glacier** for archive. | Local **MinIO** emulates S3 for dev. |

**Postgres** in the diagram remains **Amazon RDS for PostgreSQL** or **Aurora PostgreSQL** in production for the transactional control plane.

**Why this matters for the SRS:** Phases **1–2** (pipeline, distribution, insights) and **NFR-OBS / NFR-REL** assume these capabilities exist so the product meets **reliability, observability, and scale** targets—not only CRUD in the API.

### 3.2 Environments

- **Local dev**: docker compose services + local Node processes.
- **Staging/prod**: cloud-managed equivalents (Postgres, object storage, search, analytics).

### 3.3 Data segregation

**NFR-TENANT-01**: No cross-tenant reads/writes; every row is tenant-scoped or platform-scoped.

---

