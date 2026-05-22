[← SRS index](README.md)

## 4) Global non-functional requirements (NFR)

### 4.1 Security

- **NFR-SEC-01**: JWT/OIDC tokens must be validated on every request; rotate signing keys.
- **NFR-SEC-02**: Secrets (webhook secrets, provider keys) must be encrypted at rest.
- **NFR-SEC-03**: Audit trail must be tamper-evident (append-only semantics + export integrity).

### 4.2 Reliability & performance

- **NFR-PERF-01**: p95 API latency < 300ms for common reads (library list, content details) at expected load.
- **NFR-REL-01**: Job orchestration must be idempotent and retry-safe.
- **NFR-REL-02**: Webhook delivery must retry with backoff and provide replay.

### 4.3 Observability

- **NFR-OBS-01**: Structured logs, traces, and metrics for API and workers.
- **NFR-OBS-02**: Every asset/job has an end-to-end correlation id.

### 4.4 Compliance & privacy

- **NFR-COMP-01**: Support retention policies by tenant and region.
- **NFR-COMP-02**: Consent/DSR workflows supported for privacy programs (module-level requirements below).

---

