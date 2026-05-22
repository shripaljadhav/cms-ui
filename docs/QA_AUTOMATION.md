# QA Automation — Playwright + test catalog

## Where to run from the UI

**Operations → Test automation** (`/operations/qa`)

- Browse the test catalog (multi-step journeys + smoke cases)
- **Run all E2E** or **Run smoke** (spawns Playwright via API when enabled)
- Save correction notes on failures; download catalog CSV

## Setup

```bash
npm install
npx playwright install chromium

docker compose up -d
cd backend && npm run start:dev
npm run dev   # http://127.0.0.1:5173
```

## Coverage (honest)

| Layer | Specs | What it proves |
|-------|--------|----------------|
| **Demo journeys** | `e2e/tests/demo-journeys.spec.js` (`TC-JRN-001` … `015`) | One **deep** test per step in `docs/DEMO_FLOW.md` — create/edit/delete, API outcomes, playback decision, etc. |
| **Smoke UI** | `e2e/tests/*.spec.js` (except journeys) | Page loads, key controls visible, a few happy-path POSTs |
| **API contracts** | `e2e/tests/api/demo-flow-apis.spec.js` | Nest endpoints return 2xx + minimal JSON shape |

Journeys are the source of truth for “can we run the demo script?” Smoke tests are regression guards, not full coverage.

```bash
npm run test:e2e:journeys   # 15 demo-step journeys only
npm run test:e2e            # full suite (journeys + smoke + API)
npm run test:e2e:report
node qa/sync-catalog.mjs    # refresh qa/test-catalog.json from spec titles + @steps
```

## Environment

| Variable | Default |
|----------|---------|
| `E2E_BASE_URL` | `http://127.0.0.1:5173` |
| `E2E_EMAIL` | `admin@demo.local` |
| `E2E_PASSWORD` | `admin123` |
| `E2E_TENANT` | `demo` |

## Files

| Path | Purpose |
|------|---------|
| `qa/test-catalog.json` | Catalog synced from Playwright (`testType`: `journey` \| `ui` \| `api`) |
| `qa/reports/latest.json` | Last JSON report |
| `e2e/tests/demo-journeys.spec.js` | 15 demo-flow journey specs |
| `backend/src/qa/` | Catalog + run API |

## CI

GitHub Actions job **`e2e`** runs `npm run test:e2e` (includes journeys). For faster PR signal, add `npm run test:e2e:journeys` as a required check if desired.
