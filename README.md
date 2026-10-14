# Purchase Approval

Web app for a rigid purchase-approval workflow: an Operation Manager submits a budgeted request, a Boss and then a Finance Manager review it, Purchasing logs a receipt photo, and a variance check either auto-closes within budget or keeps the request open for Boss and Finance Manager acknowledgment when over budget. After reject or refuse, the Operation Manager sees **Needs revise** and may revise, resubmit, or **Withdraw** (soft end). There is no cash ledger or opening-balance dashboard.

Product rules (roles, FSM, fields, English-only UI) live in [`PROJECT_SPEC.md`](./PROJECT_SPEC.md). A visual twin is [`PROJECT_SPEC.html`](./PROJECT_SPEC.html).

**v1 locks:** currency is **MMK**; display timezone is **Asia/Yangon**; notifications are in-app only; one role per user.

## Architecture

Two independent applications. Not a monorepo — no npm workspaces, Turborepo, or Nx. Each folder has its own `package.json` and `node_modules`.

```text
Browser (Vite SPA :5173)
        |
        |  Authorization: Bearer <JWT>
        |  VITE_API_BASE_URL → http://localhost:3000
        v
Express API (:3000)  /api/v1/*   /health
        |
        v
PostgreSQL 16 (Docker, host port 5434)
```

- The SPA never trusts a client-supplied `status`. Only the API FSM applies transitions.
- JWT payload is `{ sub, role }`. RBAC is enforced on every mutating endpoint.
- Anyone authenticated may list and open requests. Mutation UI and APIs are limited to the **concerned actor** for the current status (`409 ILLEGAL_TRANSITION` otherwise).

### Workflow (FSM)

```text
SUBMITTED → PENDING_BOSS → PENDING_FINANCE → APPROVED_READY
        → RECEIPT_LOGGED → VARIANCE_REVIEW → CLOSED
                                      ↘ (over budget) stay VARIANCE_REVIEW
                                        until Boss + Finance acknowledge → CLOSED
```

Reject from Boss or Finance, or Purchasing refuse, returns the request to `SUBMITTED` (Display Status **Needs revise**) and notifies the Operation Manager in-app. OM may Save, Submit, or **Withdraw** → `WITHDRAWN`. Over-budget after a receipt does **not** restart — both Boss and Finance Manager must Acknowledge. There is no persisted `REJECTED` status. SPA create has **Submit** only (no Save draft). Requests list has no Submitter column.

| Role | Who | Acts when |
| --- | --- | --- |
| `OPERATION_MANAGER` | Operation Manager | Own request on Needs revise (Save / Submit / Withdraw); create+submit |
| `BOSS` | Boss | `PENDING_BOSS` (approve/reject); over-budget `VARIANCE_REVIEW` Acknowledge; same user-admin as Admin |
| `FINANCE_MANAGER` | Finance Manager | `PENDING_FINANCE` (approve/reject); over-budget `VARIANCE_REVIEW` Acknowledge. Cannot manage users. |
| `PURCHASING` | Purchasing | `APPROVED_READY` (receipt or refuse). Separate person from Operation Manager. |
| `ADMIN` | Identity admin | Users only. Read-only on purchase requests. Never Approve/Reject/receipt/Acknowledge. |

There is no public register and no email invite. Admin or Boss create every user on `/users`. Local seed has the first Admin. Hosted first-Admin is deferred until deploy.

## Technology stack

| Layer | Stack |
| --- | --- |
| Frontend (`frontend/`) | Vite 8, React 19, TypeScript, Tailwind CSS v4, shadcn/ui (Base UI), React Router, TanStack Query, React Hook Form + Zod, i18n `en` only |
| Backend (`backend/`) | Express 5, TypeScript, Prisma 7, PostgreSQL 16, JWT, express-validator, helmet, CORS, multer (receipt photos) |
| Tests | Vitest + Testing Library (frontend); Jest + Supertest (backend) |
| Local DB | Docker Compose `postgres:16`, host port **5434** → container 5432 |

Prisma **7** is required (`prisma@7`). Do not install Prisma 8 for this project.

## Setup

Prerequisites: **Node.js 20+**, **npm**, and **Docker** (for Postgres).

### 1. Database

```bash
cd backend
docker compose up -d
```

Compose creates `purchase_approval` and `purchase_approval_test`. Host port `5434` avoids clashing with a local Postgres on `5432`.

### 2. API

```bash
cd backend
cp .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npm run db:seed
npm run dev
```

API: http://localhost:3000 — health check: `GET /health`.

Edit `JWT_SECRET` in `backend/.env` before any non-local use. Seed users (password `Password123!`, local only):

| Email | Role |
| --- | --- |
| `admin@local.test` | ADMIN |
| `boss@local.test` | BOSS |
| `finance@local.test` | FINANCE_MANAGER |
| `operations@local.test` | OPERATION_MANAGER |
| `purchasing@local.test` | PURCHASING |

### 3. Web app

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

UI: http://localhost:5173  

`VITE_API_BASE_URL` must match the API origin. CORS on the API is locked to `http://localhost:5173`. If Vite binds **5174** because 5173 is taken, stop the extra process or update both `VITE_API_BASE_URL` usage (keep the SPA on 5173) and `CORS_ORIGIN`.

## Development workflow

Run API and SPA in two terminals (`backend`: `npm run dev`, `frontend`: `npm run dev`). Change the spec first when product behavior changes; keep `frontend/src/types/api.ts` aligned with `/api/v1`.

| Command | Where | Purpose |
| --- | --- | --- |
| `npm run dev` | both | Watch / HMR |
| `npm run build` | both | Production build |
| `npm run test` | backend | Jest unit + integration (`--runInBand`, needs Postgres) |
| `npm run test:run` | frontend | Vitest once |
| `npm run test` | frontend | Vitest watch |
| `npm run lint` | both | ESLint (API) / Oxlint (SPA) |
| `npm run typecheck` | backend | `tsc --noEmit` |
| `npm run db:migrate` | backend | Prisma migrate (dev) |
| `npm run db:seed` | backend | Upsert seed users |

Receipt and proposal photos are stored under `backend/uploads/receipts/` (gitignored). Profile pictures are stored under `backend/uploads/avatars/` (gitignored). On the free **Render + Supabase** demo, set `FILE_STORAGE=supabase` so photos survive API sleeps and deploys (private buckets `receipts` + `avatars`; proposal photos share the `receipts` bucket). Settings has theme, change password, and display facts (Myanmar time, MMK, English). There are no cash / cash-equivalent opening balances. There is no public register.

## Demo (free): Render + Supabase

Use this to try the app at $0. The API **sleeps after ~15 minutes idle** (next click can take 30–60 seconds). The Supabase project **pauses after ~1 week unused**. A GitHub Action (`.github/workflows/keep-hosted-demo-awake.yml`) calls hosted `GET /health` (which runs `SELECT 1`) three times daily so the DB receives a few requests each day. The workflow must be on the default branch. It prevents inactivity pauses; it cannot resume an already-paused project (the owner must resume that in Supabase first). Run it manually from Actions when needed. Optional **~$7/mo** Render API **Starter** only fixes API sleep, not Supabase pause.

### 1. Supabase

1. Create a free project.
2. **SQL Editor** is not required; Prisma will create tables on first API start (`migrate deploy`).
3. **Storage → New bucket** (private, not public): `receipts` and `avatars`. Proposal photos reuse the private `receipts` bucket (no third bucket).
4. Prisma enables **row-level security** on public tables with **no** `anon` policies. Do not turn RLS off to “fix” the Advisor email, and do not paste the `anon` key into the SPA.
5. Copy:
   - **Settings → API:** Project URL → `SUPABASE_URL`
   - **Settings → API Keys → Legacy:** `service_role` JWT (starts with `eyJ`, not `sb_secret_` / not `anon`) → `SUPABASE_SERVICE_ROLE_KEY` (server only, never the frontend)
   - **Settings → Database:** URI (pooler, port **6543**, add `?sslmode=require` if missing) → `DATABASE_URL`
   - Same page, **direct** URI (port **5432**, `sslmode=require`) → `DIRECT_URL`

### 2. Render

1. [dashboard.render.com](https://dashboard.render.com) → **New → Blueprint** → GitHub `Rehersalname/PurchaseApproval` (branch with `render.yaml`).
2. Fill the prompted env vars on **purchase-approval-api**:
   - `DATABASE_URL`, `DIRECT_URL`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`
   - `CORS_ORIGIN` — leave a placeholder like `https://example.com` for the first deploy
   - `JWT_SECRET` can be auto-generated
3. On **purchase-approval-web**, set `VITE_API_BASE_URL` after the API has a URL, e.g. `https://purchase-approval-api-6q3n.onrender.com` (no trailing slash).
4. After both services are live, set API `CORS_ORIGIN` to the static site URL (`https://purchase-approval-web-6q3n.onrender.com`) and **Manual Deploy** the API.
5. Redeploy the static site if you set `VITE_API_BASE_URL` after the first build. Redeploy **both** API and web after schema/status changes so `prisma migrate deploy` runs (including `20260921120000_variance_dual_ack` and `20260921180000_withdrawn_status`) and the SPA rebuilds. No new env vars or Storage buckets for dual-ack variance or withdraw.

This demo:

- API: `https://purchase-approval-api-6q3n.onrender.com` — `GET /health` should return `{ "status": "ok" }`
- Web: `https://purchase-approval-web-6q3n.onrender.com`

There is **no** public register. An Admin or Boss creates users on `/users`. Do **not** run `npm run db:seed` against Supabase (`Password123!` / `*.local.test` are local-only).

**First Admin on hosted (until §14 bootstrap ships):** after migrate succeeds, insert one Admin with a strong password via Prisma Studio (or a one-off SQL/`bcrypt` hash), then log in and create the other roles on `/users`. Example pattern (change these):

| Email | Role | Password (example — pick your own) |
| --- | --- | --- |
| `admin@yourcompany.com` | ADMIN | `NaraAdmin!2026` |
| `boss@yourcompany.com` | BOSS | `NaraBoss!2026` |
| `finance@yourcompany.com` | FINANCE_MANAGER | `NaraFinance!2026` |
| `operations@yourcompany.com` | OPERATION_MANAGER | `NaraOps!2026` |
| `purchasing@yourcompany.com` | PURCHASING | `NaraBuy!2026` |

Change every password after first login (Settings). Do not reuse the local seed password on the demo.

`GET https://<api-host>/health` should return `{ "status": "ok" }`.

Optional **~$7/mo:** on the API service, change the instance to **Starter** so it does not sleep.

## Deploy on DigitalOcean App Platform

The repo includes [`.do/app.yaml`](./.do/app.yaml). App Platform builds the Express API (`backend/`) as a web service, the Vite SPA (`frontend/`) as a static site, and a managed PostgreSQL 16 database. The SPA is served at `/`; the API is at `/api` and `/health` on the same hostname. Production builds call the API same-origin (do not set `VITE_API_BASE_URL` on the static site).

Pushes to **`main`** auto-deploy (`deploy_on_push: true`).

### First-time create

1. Connect GitHub to DigitalOcean ([link your GitHub account](https://cloud.digitalocean.com/apps)).
2. Create the app from this spec (requires [doctl](https://docs.digitalocean.com/reference/doctl/how-to/install/)):

```bash
doctl auth init
doctl apps create --spec .do/app.yaml
```

Or in the control panel: **Create App** → GitHub → `Rehersalname/PurchaseApproval` → branch `main`. If DigitalOcean detects `.do/app.yaml`, keep those settings.

3. In **Settings → api → Environment Variables**, replace `JWT_SECRET` with a random string of at least 32 characters. Mark it as encrypted/secret. Set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` (service role, API only). Create private Storage buckets `receipts` and `avatars`.
4. Wait for the first deploy. Open the app URL; `GET /health` should return `{ "status": "ok" }`.
5. Hosted first-Admin bootstrap is not decided yet (see `PROJECT_SPEC.md` §14). Do **not** add a public register page to create the first Admin. Do **not** run the local seed in production (`admin@local.test` / `Password123!`).

Later deploys: merge to `main` and push. DigitalOcean rebuilds both components and runs `prisma migrate deploy` before the API starts.

### Notes

- Region is **Singapore (`sgp`)**. Change `region` in `.do/app.yaml` if you want another [App Platform region](https://docs.digitalocean.com/products/app-platform/details/availability/).
- The database in the spec is `production: false` (dev-sized). Upgrade in the control panel when you need HA.
- Receipt and avatar files use `FILE_STORAGE=supabase` (private buckets). Do not rely on the API container disk. `DIRECT_URL` is the managed Postgres URL for `prisma migrate deploy`.
- Custom domain: add it on the app in DigitalOcean; CORS uses `${APP_URL}` so it follows the primary URL.

## Directory structure

```text
PurchaseApproval/
├── PROJECT_SPEC.md              Source of truth for product behavior
├── PROJECT_SPEC.html            Visual twin of the spec
├── README.md
├── .do/app.yaml                 DigitalOcean App Platform spec
├── render.yaml                  Render + Supabase free demo blueprint
├── frontend/                    Vite React SPA (port 5173)
│   ├── src/
│   │   ├── app/                 Providers + router
│   │   ├── components/          Layout, shadcn/ui, presentational widgets
│   │   ├── features/            Auth, queues, requests
│   │   ├── pages/               Route screens
│   │   ├── lib/                 API client, money, Yangon datetime, receipt compress
│   │   ├── types/api.ts         Strict API payload types
│   │   └── i18n/locales/en/
│   ├── .env.example             VITE_API_BASE_URL=http://localhost:3000
│   └── package.json
├── backend/                     Express REST API (port 3000)
│   ├── src/
│   │   ├── server.ts            Listen only
│   │   ├── app.ts               createApp() for tests
│   │   ├── domain/              Pure FSM + variance
│   │   ├── routes/v1/           Thin HTTP wiring
│   │   ├── controllers/
│   │   ├── services/            Prisma, receipt storage
│   │   ├── middleware/          JWT, RBAC, validation, i18n, errors
│   │   └── locales/en/
│   ├── prisma/                  Schema, migrations, seed
│   ├── docker-compose.yml       postgres:16 on host 5434
│   ├── uploads/receipts/        Multipart receipt files (not public/)
│   ├── uploads/avatars/         Profile pictures (not public/)
│   ├── .env.example
│   └── package.json
└── .cursor/                     Project agent skills (optional for humans)
```

Routes (SPA): `/`, `/login`, `/profile`, `/settings`, `/requests`, `/requests/new`, `/requests/:id`, `/reports`, `/users` (Admin and Boss). No `/register`.
