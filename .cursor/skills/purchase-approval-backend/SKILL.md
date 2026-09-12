---
name: purchase-approval-backend
description: >-
  Scaffolds a Purchase Approval REST API with Node.js (Express or NestJS) or
  Python (FastAPI), PostgreSQL, Prisma ORM, JWT stateless authentication, tsx
  watch mode, strict RBAC on every endpoint, a pure Finance Variance Check
  utility with Within Budget and Over Budget unit tests, layered
  routes/controllers/services/middleware/validators/utilities, JWT
  register/login with token verification, error handling, request validation,
  environment configuration, Prisma migrations, API versioning, multipart
  receipt photo storage (local uploads/receipts or private Supabase
  Storage), Render + Supabase hosting with a later ~$7 Starter API, and
  standard unit and integration tests. Use when creating this backend, an
  Express Prisma PostgreSQL API, or when the user asks for this stack.
---

# Purchase Approval Backend

This file is a **spec for a future agent**. Follow it to scaffold the API. Do not invent alternate libraries. Do not scaffold in the same turn this skill is only being authored.

Read supporting files only as needed:

- Install and config → [stack-setup.md](stack-setup.md)
- Layers, JWT, errors, Prisma models → [architecture.md](architecture.md)
- RBAC on every endpoint → [rbac.md](rbac.md)
- Finance Variance Check (pure function) → [finance-variance.md](finance-variance.md)
- NestJS / FastAPI escape hatches → [hosts.md](hosts.md)
- Render + Supabase + `FILE_STORAGE` → [hosting.md](hosting.md)
- Required unit and integration tests → [tests.md](tests.md)

## Host choice

**Default: Node.js + Express 5 + TypeScript.** Matches the required folder split (routes, controllers, services, middleware, validators, utilities). **Use tsx for development watch mode.**

**Node escape hatch: NestJS 11** — if the user names NestJS. Same PostgreSQL, Prisma 7, JWT, RBAC, variance util, `/api/v1` contract. Nest maps layers to modules / controllers / services / guards / pipes. Dev watch is `nest start --watch` (official); do not force `tsx` onto Nest CLI.

**Python escape hatch: FastAPI** — if the user names Python or FastAPI. Same REST contract, RBAC, and **identical** variance function tests. **Do not use Prisma** on this host: the Prisma Python client was deprecated (2025-03-23). Use SQLModel (or SQLAlchemy 2) + Alembic + PostgreSQL. Dev reload is `uvicorn --reload` (`tsx` is Node-only).

Do **not** mix hosts. Do **not** use Passport, sessions/cookies for auth, GraphQL, or Prisma 8 (`prisma@latest` as of 2026-08-28 is a new contract/query API). Pin **Prisma 7** (`prisma@7` / `prisma@prev`) for classic `schema.prisma` + `prisma migrate`.

Versions observed 2026-09: Node **22.22+**, Express **5.2.x**, Prisma ORM **7.10.x** (fully supported), Prisma 8 is `prisma@latest` but **not** this starter, NestJS **11**, FastAPI current, `tsx` **4.x** (`tsx watch`), `jsonwebtoken` **9**, PostgreSQL **15+**.

Official sources:

- https://expressjs.com/en/5x/starter/installing/
- https://www.npmjs.com/package/tsx
- https://www.prisma.io/docs/orm/v7
- https://www.prisma.io/changelog/2026-08-28
- https://docs.nestjs.com/guards
- https://fastapi.tiangolo.com/tutorial/security/oauth2-jwt/
- https://github.com/RobertCraigie/prisma-client-py/issues/1073

## Locked stack (Express default)

| Layer | Choice |
| --- | --- |
| Runtime | Node.js **22.22+**, TypeScript (`strict`) |
| HTTP | Express 5 |
| Dev watch | `tsx watch` (not ts-node, nodemon, or ts-node-dev) |
| ORM | Prisma **7.x** (`prisma@7` + `@prisma/client@7` + `@prisma/adapter-pg`) |
| Database | PostgreSQL **15+** (dev, test, and production — no SQLite) |
| Validation | `express-validator` |
| Auth | JWT (`jsonwebtoken`) + `bcryptjs`, Bearer, **stateless** (role in token) |
| Security | `helmet` + `cors` |
| Tests | Jest + ts-jest + Supertest |
| Lint | ESLint flat config + `typescript-eslint` |

Build a secure, stateless REST API. Enforce strict Role-Based Access Control (RBAC) on every endpoint. Isolate the Finance Variance Check into a standalone, pure utility function and write comprehensive unit tests for both 'Within Budget' and 'Over Budget' scenarios.

Include a standard project structure with proper separation of routes, controllers, services, middleware, validators, and utilities. Include standard JWT register/login with token verification, proper error handling, request validation, environment configuration, Prisma migrations, and API versioning.

## Workflow

Copy and track:

```
Progress:
- [ ] Pick host (Express default, or Nest / FastAPI)
- [ ] npm init, TypeScript, tsx watch, Express 5, helmet, CORS
- [ ] Env module + PostgreSQL via Docker Compose
- [ ] Prisma 7 schema + first migration (User + PurchaseRequest)
- [ ] Layered folders
- [ ] API versioning under /api/v1
- [ ] JWT register / login / me + token verification
- [ ] RBAC deny-by-default on every endpoint
- [ ] Finance variance pure util + unit tests
- [ ] Purchase-request + queue endpoints
- [ ] Central error handler + validators
- [ ] Unit + integration tests + npm test passing
```

1. Scaffold. Keep `createApp()` in `src/app.ts` and `listen()` only in `src/server.ts`.
2. Follow [stack-setup.md](stack-setup.md).
3. Implement [architecture.md](architecture.md), [rbac.md](rbac.md), [finance-variance.md](finance-variance.md).
4. Align HTTP shapes with the sibling skill `purchase-approval-frontend` (`/api/v1`, `{ user, accessToken }`, `{ items }`, `{ purchaseRequest }`).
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
  utils/finance-variance.ts
  types/express.d.ts
prisma/
  schema.prisma
  migrations/
tests/
  setup.ts
  unit/finance-variance.test.ts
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

`utils/finance-variance.ts` must stay **pure**: no I/O, no Prisma, no Express.

Controllers call `next(error)` or rely on Express 5 async rejection forwarding. Services throw `HttpError`.

## HTTP contract

Versioned prefix: **`/api/v1`**. Unversioned: `GET /health`.

```
POST /api/v1/auth/register  { name, email, password }  → 201 { user, accessToken }
POST /api/v1/auth/login     { email, password }        → 200 { user, accessToken }
GET  /api/v1/auth/me        Authorization: Bearer <jwt> → 200 { user }

POST /api/v1/purchase-requests
GET  /api/v1/purchase-requests/:id
GET  /api/v1/purchase-requests/export              CSV; any authenticated; same filters as list
GET  /api/v1/finance/reports                       closed requests; any authenticated; from/to
GET  /api/v1/finance/reports/export                CSV; any authenticated; from/to
GET  /api/v1/queues/manager
GET  /api/v1/queues/boss
GET  /api/v1/queues/buyer
GET  /api/v1/queues/finance
POST /api/v1/purchase-requests/:id/manager-review
POST /api/v1/purchase-requests/:id/boss-review
POST /api/v1/purchase-requests/:id/receipt          multipart: amount + file receipt
GET  /api/v1/purchase-requests/:id/receipt-file     streams stored image
POST /api/v1/purchase-requests/:id/finance-review
GET  /api/v1/users
POST /api/v1/users
PATCH /api/v1/users/:id
```

`POST .../receipt` is **multipart/form-data**, not JSON. Do not accept a typed `receiptUrl`. Align with the sibling frontend (`api.postForm` / `LogReceiptFormFields`).

`user` is `{ id, name, email, role, isActive }` — never `passwordHash`. Roles: `BUYER` | `MANAGER` | `BOSS` | `ADMIN`. **`MANAGER` is the Finance Manager**. **`ADMIN`** manages users only (not Approve/Reject). **`BOSS`** may also manage users. There is no `FINANCE` role. Register always creates `BUYER`. Deactivated login → `401 ACCOUNT_DISABLED`. Last Admin cannot be deactivated (`409 LAST_ADMIN`).

List responses: `{ items }`. Mutations: `{ purchaseRequest }`.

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
- Every non-public route returns 401 without a token and 403 for the wrong role
- Invalid bodies return 422
- Passwords are bcrypt-hashed; JWT is verified on protected routes
- Buyer receipt upload calls `checkFinanceVariance`; equal/under → `RECONCILED`, over → `PENDING_FINANCE_REVIEW`
- Missing/non-image/oversized receipt → 422; photo stored via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket). Public JSON uses authenticated `GET .../receipt-file` only.
- `GET :id` returns `events`; CSV export endpoints require auth and return `text/csv`
- Error `message` strings are English only
- Variance unit tests cover Within Budget and Over Budget without touching the database
