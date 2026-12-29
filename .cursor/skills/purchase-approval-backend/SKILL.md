---
name: purchase-approval-backend
description: >-
  Implements and maintains the Purchase Approval Express API (Prisma 7,
  PostgreSQL, JWT, RBAC, FSM, variance as approval routing, receipt
  storage). Use when changing backend/ or this API stack. This repo is Express
  only — not NestJS or FastAPI. Approval only — no cash ledger.
---

# Purchase Approval Backend

This repo’s API is **Express 5** in `backend/`. Product locks: [purchase-approval](../purchase-approval/SKILL.md). `PROJECT_SPEC.md` wins on statuses and fields.

Read supporting files only as needed:

- Install and config → [stack-setup.md](stack-setup.md) (**bootstrap only** — app already shipped)
- Layers, JWT, errors, Prisma models → [architecture.md](architecture.md)
- RBAC on every endpoint → [rbac.md](rbac.md)
- Variance check (pure function) → [variance.md](variance.md)
- Render + Supabase + `FILE_STORAGE` → [hosting.md](hosting.md)
- Required unit and integration tests → [tests.md](tests.md)

## Host

**Node.js + Express 5 + TypeScript.** Folder split: routes, controllers, services, middleware, validators, utilities. **Use tsx for development watch mode.** Do not switch this repo to NestJS or FastAPI.

Do **not** mix hosts. Do **not** use Passport, sessions/cookies for auth, GraphQL, or Prisma 8 (`prisma@latest` as of 2026-08-28 is a new contract/query API). Pin **Prisma 7** (`prisma@7` / `prisma@prev`) for classic `schema.prisma` + `prisma migrate`.

Versions observed 2026-09: Node **22.22+**, Express **5.2.x**, Prisma ORM **7.10.x** (fully supported), Prisma 8 is `prisma@latest` but **not** this starter, `tsx` **4.x** (`tsx watch`), `jsonwebtoken` **9**, PostgreSQL **15+**.

Official sources:

- https://expressjs.com/en/5x/starter/installing/
- https://www.npmjs.com/package/tsx
- https://www.prisma.io/docs/orm/v7
- https://www.prisma.io/changelog/2026-08-28

## Locked stack (Express default)

| Layer | Choice |
| --- | --- |
| Runtime | Node.js **22.22+**, TypeScript (`strict`) |
| HTTP | Express 5 |
| Dev watch | `tsx watch` (not ts-node, nodemon, or ts-node-dev) |
| ORM | Prisma **7.x** (`prisma@7` + `@prisma/client@7` + `@prisma/adapter-pg`) |
| Database | PostgreSQL **15+** (dev, test, and production — no SQLite) |
| Validation | `express-validator` |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs`, Bearer, **stateless** (role reloaded from the database on each request) |
| Security | `helmet` + `cors` |
| Tests | Jest + ts-jest + Supertest |
| Lint | ESLint flat config + `typescript-eslint` |

Build a secure, stateless REST API. Enforce strict Role-Based Access Control (RBAC) on every endpoint. Isolate the variance check into a standalone, pure utility function and write comprehensive unit tests for both 'Within Budget' and 'Over Budget' scenarios.

Include a standard project structure with proper separation of routes, controllers, services, middleware, validators, and utilities. Include standard JWT login with token verification (no public register), proper error handling, request validation, environment configuration, Prisma migrations, and API versioning.

## Workflow

Copy and track:

```
Progress:
- [ ] Express 5 + TypeScript + tsx watch
- [ ] npm init, TypeScript, tsx watch, Express 5, helmet, CORS
- [ ] Env module + PostgreSQL via Docker Compose
- [ ] Prisma 7 schema + first migration (User + PurchaseRequest)
- [ ] Layered folders
- [ ] API versioning under /api/v1
- [ ] JWT login / me + token verification (no public register)
- [ ] RBAC deny-by-default on every endpoint
- [ ] Variance pure util + unit tests
- [ ] Purchase-request + queue endpoints
- [ ] Central error handler + validators
- [ ] Unit + integration tests + npm test passing
```

1. Scaffold. Keep `createApp()` in `src/app.ts` and `listen()` only in `src/server.ts`.
2. Follow [stack-setup.md](stack-setup.md) only when bootstrapping a new API tree; otherwise match the existing `backend/` layout.
3. Implement [architecture.md](architecture.md), [rbac.md](rbac.md), [variance.md](variance.md).
4. Align HTTP shapes with the sibling skill `purchase-approval-frontend` (`/api/v1`, `{ user, accessToken }`, `{ items, nextCursor }`, `{ purchaseRequest }`).
5. Write tests from [tests.md](tests.md). Run `npm test` before declaring done.
6. Ship `.env.example` and `docker-compose.yml`. Never commit `.env` or JWT secrets.

## File tree (required, Express)

```
src/
  server.ts
  app.ts
  config/env.ts
  db/prisma.ts
  routes/v1/index.ts
  routes/v1/auth.routes.ts
  routes/v1/purchase-requests.routes.ts
  routes/v1/queues.routes.ts
  controllers/auth.controller.ts
  controllers/purchase-requests.controller.ts
  controllers/queues.controller.ts
  services/auth.service.ts
  services/purchase-requests.service.ts
  services/file-store.ts
  services/receipt-storage.ts
  services/avatar-storage.ts
  middleware/authenticate.ts
  middleware/authorize.ts
  middleware/error-handler.ts
  middleware/not-found.ts
  middleware/validate.ts
  validators/auth.validators.ts
  validators/purchase-request.validators.ts
  utils/http-error.ts
  utils/jwt.ts
  utils/password.ts
  utils/variance.ts
  types/express.d.ts
prisma/
  schema.prisma
  migrations/
tests/
  setup.ts
  unit/variance.test.ts
  unit/
  integration/
docker-compose.yml
prisma.config.ts
eslint.config.mjs
jest.config.ts
tsconfig.json
tsconfig.build.json
.env.example
```

## Layer rules

| Layer | May import | Must not |
| --- | --- | --- |
| `routes` | validators, controllers, `authenticate`, `authorize` | Prisma, `jsonwebtoken`, variance math |
| `controllers` | services, `matchedData`, `HttpError` | Prisma, variance math |
| `services` | Prisma, `utils/*` | `req` / `res` |
| `validators` | `express-validator` | Prisma, JWT |
| `middleware` | env, jwt util, `HttpError` | create/login/variance business rules |
| `utils` | stdlib + small libs only | Express, Prisma |

`utils/variance.ts` must stay **pure**: no I/O, no Prisma, no Express.

Controllers call `next(error)` or rely on Express 5 async rejection forwarding. Services throw `HttpError`.

## HTTP contract

Versioned prefix: **`/api/v1`**. Unversioned: `GET /health`.

```
POST /api/v1/auth/login     { email, password }        → 200 { user, accessToken }
GET  /api/v1/auth/me        Authorization: Bearer <jwt> → 200 { user }

POST /api/v1/purchase-requests
GET  /api/v1/purchase-requests/:id
GET  /api/v1/purchase-requests/export              CSV; any authenticated; same filters as list; over 5000 rows → 422 EXPORT_TOO_LARGE
GET  /api/v1/outlets                               active shops; any authenticated
GET  /api/v1/reports                               snapshot (open + CLOSED/WITHDRAWN in period); any authenticated; required from/to (max 366 days)
GET  /api/v1/reports/export                        CSV snapshot columns; any authenticated; required from/to
GET  /api/v1/queues/boss
GET  /api/v1/queues/finance
GET  /api/v1/queues/purchasing
GET  /api/v1/queues/operations
POST /api/v1/purchase-requests/:id/submit
POST /api/v1/purchase-requests/:id/withdraw         OPERATION_MANAGER owner + Needs revise → WITHDRAWN
POST /api/v1/purchase-requests/:id/boss-review
POST /api/v1/purchase-requests/:id/finance-review
POST /api/v1/purchase-requests/:id/refuse           PURCHASING; `{ note }` required
POST /api/v1/purchase-requests/:id/receipt          multipart: amount + file receipt 1–5 times
GET  /api/v1/purchase-requests/:id/receipts/:receiptId/file
POST /api/v1/purchase-requests/:id/proposal-photos   OPERATION_MANAGER owner + SUBMITTED; multipart photo 1–5 times
GET  /api/v1/purchase-requests/:id/proposal-photos/:photoId/file
GET  /api/v1/users
POST /api/v1/users                                 ADMIN or BOSS; only way to add users
PATCH /api/v1/users/:id
DELETE /api/v1/users/:id                               ADMIN or BOSS → 204; not self; last Admin → 409 LAST_ADMIN; history → 409 USER_HAS_HISTORY
POST /api/v1/users/me/password                     any authenticated; `{ currentPassword, newPassword }` → 204
POST /api/v1/users/:id/password                    ADMIN or BOSS; not self; `{ password }` → 204
GET  /api/v1/notifications                         each item includes `needsAction`; `{ items, nextCursor, needsActionCount }`
POST /api/v1/notifications/:id/read
```

`POST .../receipt` is **multipart/form-data**, not JSON: one `amount` and file field `receipt` **1–5** times. Do not accept a typed `receiptUrl`. Align with the sibling frontend (`api.postForm` / `LogReceiptFormFields`).

`user` is `{ id, name, email, role, isActive, avatarUrl }` — never `passwordHash`. Roles: `OPERATION_MANAGER` | `BOSS` | `FINANCE_MANAGER` | `PURCHASING` | `ADMIN`. **`ADMIN`** manages users only (not Approve/Reject). **`BOSS`** may also manage users. There is **no** public register and **no** email invite. Create users via `POST /users` (`ADMIN` or `BOSS`). Local seed has the first Admin; hosted first-Admin is deferred. Deactivated login or a deactivated JWT → `401 ACCOUNT_DISABLED`. Last Admin cannot be deactivated, deleted, or demoted (`409 LAST_ADMIN`).

List responses: `{ items, nextCursor }` (`limit` default 50, max 100). Mutations: `{ purchaseRequest }`. `GET /purchase-requests` also returns `actionableCount`. Reports require `from`/`to` (max 366 days) and cap at 5000 rows (`422 EXPORT_TOO_LARGE`). Snapshot = open + `CLOSED`/`WITHDRAWN` in period.

Error body (all failures):

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "…", "details": [] } }
```

`details` only for validation.

## Definition of done

- `npm run build`, `npm run lint`, and `npm test` succeed
- `tsx watch` is the `dev` script (Express host)
- PostgreSQL is used in development, test, and production
- First Prisma migration is committed under `prisma/migrations/`
- Unauthenticated `/api/v1/auth/me` returns 401
- `POST /api/v1/auth/register` does not exist (404). Login is rate-limited
- Every non-public route returns 401 without a token and 403 for the wrong role
- Invalid bodies return 422
- Passwords are bcrypt-hashed; JWT is verified on protected routes
- Purchasing receipt upload calls `checkVariance`; equal/under → `CLOSED`, over → stay `VARIANCE_REVIEW` (keeps amount, receipts, proposal photos); Boss + Finance Acknowledge → `CLOSED`
- Missing/non-image/oversized/0-or-over-5 receipts → 422; photos stored via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket). Public JSON uses authenticated `GET .../receipts/:receiptId/file` only.
- `GET :id` returns `events`; CSV export endpoints require auth and return `text/csv`
- Error `message` strings are English only
- Variance unit tests cover Within Budget and Over Budget without touching the database
