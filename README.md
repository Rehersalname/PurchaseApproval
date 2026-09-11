# Purchase Approval

Web app for a rigid purchase-to-close workflow: a Buyer submits a budgeted request, a Finance Manager and then a Boss review it, the Buyer logs a receipt photo, and a variance check either auto-closes the request or sends it back to the Finance Manager for manual close. Closed actuals post to an in-app cash ledger used by dashboards and reports.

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
SUBMITTED → PENDING_MANAGER → PENDING_BOSS → APPROVED_READY
        → RECEIPT_LOGGED → FINANCE_REVIEW → CLOSED
                                      ↘ MANUAL_REVIEW → CLOSED
```

Reject from Manager or Boss returns the request to `SUBMITTED` and notifies the Buyer in-app. There is no persisted `REJECTED` status.

| Role | Who | Acts when |
| --- | --- | --- |
| `BUYER` | Submitter | Own request in `SUBMITTED` (edit/submit) and `APPROVED_READY` (receipt) |
| `MANAGER` | Finance Manager | `PENDING_MANAGER` (approve/reject) and `MANUAL_REVIEW` (close). Cannot manage users. |
| `BOSS` | Boss | `PENDING_BOSS` (approve/reject), plus the same user-admin as Admin |
| `ADMIN` | Identity admin | Users only. Read-only on purchase requests. Never Approve/Reject/receipt/close. |

Public register always creates `BUYER`. Staff accounts come from seed or from Admin/Boss on `/users`.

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
| `manager@local.test` | MANAGER (Finance Manager) |
| `buyer@local.test` | BUYER |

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
| `npm run db:seed` | backend | Upsert seed users and default accounts |

Receipt photos are stored under `backend/uploads/receipts/` (gitignored). Profile pictures are stored under `backend/uploads/avatars/` (gitignored). Opening cash balances are edited in Settings via `GET`/`PATCH /api/v1/finance/accounts`.

## Directory structure

```text
PurchaseApproval/
├── PROJECT_SPEC.md              Source of truth for product behavior
├── PROJECT_SPEC.html            Visual twin of the spec
├── README.md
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
│   │   ├── domain/              Pure FSM + finance variance
│   │   ├── routes/v1/           Thin HTTP wiring
│   │   ├── controllers/
│   │   ├── services/            Prisma, ledger, receipt storage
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

Routes (SPA): `/`, `/login`, `/register`, `/profile`, `/settings`, `/requests`, `/requests/new`, `/requests/:id`, `/reports`, `/users` (Admin and Boss).
