[← SRS index](README.md)

## 15) Local environment and demo runbook

### 15.1 Prerequisites

- Docker Desktop running
- Node 22+
- npm 10+

### 15.2 Start full local stack

1. Infrastructure:
  - `docker compose --profile full up -d`
2. Backend setup:
  - `cd backend`
  - `npm install`
  - `npm run prisma:generate`
  - `npm run db:push`
  - `npm run db:seed`
3. Start backend:
  - `npm run start:dev`
4. Start UI (new terminal, project root):
  - `npm run dev`

### 15.3 Local URLs

- UI: `http://localhost:5173`
- API: `http://localhost:4000`
- API health: `http://localhost:4000/health`
- Temporal UI: `http://localhost:8088`
- MinIO console: `http://localhost:9001`

### 15.4 Seed credentials (local dev)

- Email: `admin@demo.local`
- Password: `admin123`
- Tenant key: `demo`

### 15.5 Demo script (10-15 min)

- Login as tenant admin
- Browse content library and open content details
- Trigger/upload pipeline source and show processing status
- Show DRM/geo policy screens
- Show monetization screens (plans, coupons, tax, SSAI)
- Show QoE and revenue insights
- Show audit logs for recent mutations
- Show webhook endpoints and delivery attempts

### 15.6 Common failure recovery

- Port conflict on `4000`:
  - `lsof -ti tcp:4000 | xargs kill -9`
- DB auth mismatch:
  - ensure `DATABASE_URL` uses `127.0.0.1:5433` in `backend/.env`
- stale Prisma client:
  - run `npm run prisma:generate` again

---

