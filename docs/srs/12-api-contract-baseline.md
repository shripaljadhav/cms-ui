[← SRS index](README.md)

## 12) API contract baseline (implementation-ready)

This section converts requirements into enforceable API conventions for all teams.

### 12.1 Standard request headers

- `Authorization: Bearer <jwt>`
- `x-tenant-key: <tenantKey>` for all tenant-scoped endpoints
- `x-request-id: <uuid>` (client-generated or gateway-generated)
- `Idempotency-Key: <uuid>` for retryable mutation endpoints

### 12.2 Standard response envelope

- **Success (read)**:
  - `{ "data": <payload>, "meta": { "requestId": "...", "pagination": ... } }`
- **Success (mutation)**:
  - `{ "data": <payload>, "meta": { "requestId": "...", "auditEventId": "...", "idempotencyKey": "..." } }`
- **Error**:
  - `{ "error": { "code": "PERMISSION_DENIED", "message": "...", "details": {...}, "requestId": "..." } }`

### 12.3 Error code registry (minimum)

- `UNAUTHENTICATED` (401)
- `PERMISSION_DENIED` (403)
- `TENANT_SCOPE_REQUIRED` (400)
- `VALIDATION_ERROR` (400)
- `NOT_FOUND` (404)
- `CONFLICT` (409)
- `IDEMPOTENCY_REPLAY` (200 or 201 with replay metadata)
- `RATE_LIMITED` (429)
- `INTERNAL` (500)

### 12.4 Idempotency policy

- Required for:
  - content publish/archive/bulk operations
  - pipeline job creation/retry
  - coupon creation
  - webhook replay
- Server stores `(tenantId, endpoint, idempotencyKey, requestHash, responseHash, statusCode, createdAt)` for replay window.
- Replay window default: 24h (tenant-configurable).

### 12.5 Pagination/filter contract

- Query parameters:
  - `page`, `pageSize`, `sort`, `order`, `q`, `filters`
- Response:
  - `meta.pagination = { page, pageSize, totalItems, totalPages }`
- Filters for each module are documented in module API specs.

### 12.6 Audit contract for mutation endpoints

Every mutation must capture:

- actor user id + actor email
- tenant id/key
- action key (`content.publish`, `pipeline.retry`, etc.)
- target type/id
- before/after diff (where feasible)
- request id and idempotency key

---

