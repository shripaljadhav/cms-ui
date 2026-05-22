# Software Requirements Specification (SRS)

# Enterprise OTT CMS Platform (VOD + Live/FAST + UGC/Creator)

**Document status**: Draft v1.4  
**Audience**: Product, Engineering, QA, Security/Compliance, DevOps/SRE  
**Purpose**: This is the **engineering source of truth** for *what we will implement*, *how it works*, and *how we validate it*.

**Changelog**

- v1.0: Initial draft — Sections 0–16, modules 5.1–5.10, UI specs 11.1–11.11
- v1.1: Completed existing gaps — Section 2.3.10 (Data/Insights Analyst nav); modules 5.11–5.14 (Personalization, Gamification, Short-Form, Analytics); UI specs 11.12–11.15; missing screen specs for Notifications, Discovery, Creator Dashboard, User Management, Moderation; Section 10 and 13 updated
- v1.2: Research-driven additions — modules 5.15–5.20 (India IT Rules 2021 compliance, Accessibility/MIB 2026, Release Calendar & Lifecycle, Partner & Syndication, Multi-CDN, Live Event Operations); UI specs 11.16–11.21; Section 2.3.3 TenantAdmin nav updated; Phase plan extended to 18 months (7 phases); Section 16 open decisions expanded with 18 new items; Section 13 ownership map extended with 6 new teams
- v1.3: Section **2.3.11** — feature overview under role-based navigation (what each nav area *does* for users and operators, for presentations)
- v1.4: Section **3.1.1** — purpose of Temporal, Kafka, workers, WebSocket gateway, OpenSearch, ClickHouse (and object storage); **AWS production** mapping table

---

## Modular SRS layout

The specification is split by major section for easier navigation and reviews. **Section numbers match the original monolithic SRS** (§0–§16).

| Sec | Chapter | File |
|-----|---------|------|
| 0 | Glossary | [00-glossary.md](./00-glossary.md) |
| 1 | Scope & goals | [01-scope-goals.md](./01-scope-goals.md) |
| 2 | Personas, roles, and access model | [02-personas-roles-access.md](./02-personas-roles-access.md) |
| 3 | System overview (architecture & runtime) | [03-system-overview-architecture.md](./03-system-overview-architecture.md) |
| 4 | Global non-functional requirements (NFR) | [04-non-functional-requirements.md](./04-non-functional-requirements.md) |
| 5 | Modules and functional requirements (FR) | [05-modules-functional-requirements.md](./05-modules-functional-requirements.md) |
| 6 | API requirements (global) | [06-api-requirements-global.md](./06-api-requirements-global.md) |
| 7 | Data requirements | [07-data-requirements.md](./07-data-requirements.md) |
| 8 | Eventing requirements | [08-eventing-requirements.md](./08-eventing-requirements.md) |
| 9 | Testability & validation (Definition of Done) | [09-testability-validation.md](./09-testability-validation.md) |
| 10 | Appendix: Module list (for UI mapping) | [10-appendix-module-list.md](./10-appendix-module-list.md) |
| 11 | UI specification (screen-by-screen “what we will build”) | [11-ui-specification.md](./11-ui-specification.md) |
| 12 | API contract baseline (implementation-ready) | [12-api-contract-baseline.md](./12-api-contract-baseline.md) |
| 13 | Module-to-API ownership map | [13-module-api-ownership-map.md](./13-module-api-ownership-map.md) |
| 14 | Delivery plan (engineering execution) | [14-delivery-plan.md](./14-delivery-plan.md) |
| 15 | Local environment and demo runbook | [15-local-environment-runbook.md](./15-local-environment-runbook.md) |
| 16 | Open decisions log (must close before production) | [16-open-decisions-log.md](./16-open-decisions-log.md) |

### Conventions

- Cross-links inside chapters may refer to “Section N”; use the table above to open the matching file.
- **Engineering source of truth** is this folder; the file `docs/SRS_OTT_CMS.md` is a short pointer to this index.

---
