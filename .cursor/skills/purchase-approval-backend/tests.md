# Tests

Jest + ts-jest + Supertest on Express. Do not skip required files. `npm test` is `jest --runInBand`.

## Setup

`tests/setup.ts`:

- Load `.env.test`
- Apply migrations to `purchase_approval_test` (`prisma migrate deploy`)
- `beforeEach`: delete events, notifications, receipts, proposal photos, purchase requests, outlets, users (order matters for FKs)
- `afterAll`: `disconnectPrisma()`

Integration tests import `createApp()` — never `listen()`.

## Unit (`tests/unit/`)

### `variance.test.ts` (required, comprehensive)

See [variance.md](variance.md). Must include both **Within Budget** and **Over Budget** groups, plus invalid-input throws. Zero database.

### `password.test.ts`

- Hash differs from plaintext; verify true/false

### `jwt.test.ts`

- Round-trip `sub` and `role`
- Tampered / garbage → 401 `UNAUTHORIZED`
- Expired (`expiresIn: "0s"`) → 401

### `http-error.test.ts`

- Stores `statusCode`, `code`, optional `details`

### `env.test.ts`

- Missing or short `JWT_SECRET` throws
- Non-postgres `DATABASE_URL` throws
- Default `FILE_STORAGE` is `local`; `supabase` without `SUPABASE_URL` / service role throws
- Integration receipt/avatar/proposal tests stay on `FILE_STORAGE=local` (no live Supabase)

### `auth.service.test.ts`

Mock Prisma user delegate.

- Login returns user + token, no `passwordHash`
- Bad password and unknown email → 401 `INVALID_CREDENTIALS`
- Deactivated user → 401 `ACCOUNT_DISABLED`
- There is no `register` method

### `authorize.test.ts`

- Missing `req.role` → 401
- Role not allowed → 403
- Allowed role calls `next()`

### `purchase-fsm.test.ts`

- Legal transitions for Boss / Finance / Purchasing refuse / variance
- Illegal jumps throw / return false

### `report-snapshot.test.ts`

- Last `SUBMIT` cycle cells for Finance reject → OM `REVISE`, Boss `APPROVED`, Finance `REJECTED`, Purchasing `null`

## Integration (`tests/integration/`)

### `health.test.ts`

- `GET /health` → 200 `{ status: "ok" }`

### `auth.test.ts`

- `POST /auth/register` → 404 (no public register)
- Login → token works on `GET /me`
- `GET /me` missing/bad token → 401
- Deactivated JWT → 401 `ACCOUNT_DISABLED`
- Login burst → 429 `TOO_MANY_REQUESTS`
- Unknown `/api/v1/nope` → 404

Create test users with the helper (`ADMIN`/`BOSS` `POST /users` or Prisma insert). Do not call a register route.

### `rbac.test.ts`

- Boss queue without token → 401
- Operation Manager token on `/queues/boss` → 403
- Boss token → 200 `{ items, nextCursor }`
- Wrong role on finance-review / receipt / refuse → 403
- Audit: every `/api/v1` route is public-allow-listed (`/auth/login` only) or has `authenticate` + `authorize` (inspect the Express layer stack)

### `users.test.ts`

- Finance / Purchasing / Operation Manager on `POST /users` and `DELETE /users/:id` → 403
- Admin deletes a user with no history → 204; login for that email → 401
- Cannot delete self → 403
- Deleting or demoting the last active Admin → 409 `LAST_ADMIN`
- User who submitted a request → 409 `USER_HAS_HISTORY`

### `reports.test.ts`

- Unauthenticated `GET /reports/export` → 401
- Missing `from`/`to` on `GET /reports` → 422
- After a close, `GET /reports?from&to` returns that `CLOSED` row with snapshot cells and `createdAt`
- Finance reject appears as OM `REVISE`, Boss `APPROVED`, Finance `REJECTED`, Purchasing `null`
- CSV header starts with `number,date,description,outlet,...`
- `GET /summary` and `GET /accounts` → 404
- Reports stay readable by any authenticated role

### `purchase-flow.test.ts`

Seed users: `OPERATION_MANAGER`, `BOSS`, `FINANCE_MANAGER`, `PURCHASING`. Happy path:

1. Operation Manager creates (with `outletId`) and submits → `PENDING_BOSS`
2. Boss approve → `PENDING_FINANCE`
3. Finance approve → `APPROVED_READY`
4. Purchasing **receipt** (multipart, **1–5** JPEGs + one `amount`) **within budget** → `CLOSED`
5. Repeat 1–3; Purchasing receipt **over budget** → `SUBMITTED` (amount and receipts cleared)
6. Purchasing **refuse** with note → `SUBMITTED`

Also: Boss/Finance reject → `SUBMITTED` (Display **Needs revise**); OM withdraw → `WITHDRAWN`; withdraw without prior `SUBMIT` → 409; wrong-status approve → 409; receipt without file or with a non-image → 422; missing `outletId` → 422. No ledger row on close.

Proposal photos: empty POST → 422; Purchasing → 403; Operation Manager owner while `SUBMITTED` → 200; unauth GET file → 401; Boss GET file → 200; over-budget keeps `proposalPhotos` and receipts.

## Rules

- Assert status, `error.code`, and payload shapes
- Variance math is unit-tested in isolation; integration only checks resulting `status`
- Keep test DB gitignored data; commit migrations
