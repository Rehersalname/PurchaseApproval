# Architecture

## Boot

`src/server.ts` loads env, then `app.listen(env.PORT)`.

`src/app.ts` exports `createApp()` used by tests:

1. `helmet()`
2. `express.json()` (JSON routes only; multer reads multipart on receipt / proposal-photo / avatar routes)
3. `cors({ origin: env.CORS_ORIGIN })`
4. Production: `trust proxy` so login rate-limit sees the real client IP
5. `GET /health` → async; `SELECT 1` via Prisma; `{ status: "ok" }` (200) or `{ status: "unavailable" }` (503)
6. `app.use("/api/v1", v1Router)` — `POST /auth/login` is rate-limited (20 / 15 min; looser in test)
7. `notFound` (404 `NOT_FOUND`)
8. `errorHandler` (4-arg)

Express 5 forwards rejected promises from async handlers — do not add `express-async-errors`.

No sessions, no cookies for auth, no CSRF (Bearer tokens). Stateless JWT only.

## Env

`src/config/env.ts` reads `process.env` once and throws on boot if required keys are missing or invalid:

- `NODE_ENV`: `development` | `test` | `production`
- `PORT`: number, default `3000`
- `DATABASE_URL`: must start with `postgres`
- `JWT_SECRET`: min 32 chars
- `JWT_EXPIRES_IN`: default `8h`
- `CORS_ORIGIN`: non-empty
- `UPLOADS_DIR`: optional; default `uploads/receipts`. Tests must use a temp directory. Also stores proposal photos when `FILE_STORAGE=local`.
- `AVATARS_DIR`: optional; default `uploads/avatars`. Tests must use a temp directory.
- `FILE_STORAGE`: `local` (default) | `supabase`. Hosted demo uses `supabase`.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: required when `FILE_STORAGE=supabase`. API-only; never ship to the SPA.
- `SUPABASE_RECEIPTS_BUCKET` / `SUPABASE_AVATARS_BUCKET`: optional; defaults `receipts` / `avatars`. Proposal photos use the receipts bucket.
- `DIRECT_URL`: optional; Prisma migrate against Supabase direct `:5432`. Local falls back to `DATABASE_URL`.

See [hosting.md](hosting.md) for Render Free vs later Starter (~$7) and why files never live on a Render disk.

## Prisma models

Roles and statuses follow `PROJECT_SPEC.md` (not the old BUYER/MANAGER scaffold):

```prisma
enum Role {
  OPERATION_MANAGER
  BOSS
  FINANCE_MANAGER
  PURCHASING
  ADMIN
}

enum PurchaseRequestStatus {
  SUBMITTED
  PENDING_BOSS
  PENDING_FINANCE
  APPROVED_READY
  RECEIPT_LOGGED
  VARIANCE_REVIEW
  CLOSED
  WITHDRAWN
}
```

Core models: `User` (optional avatar fields), `Outlet` (shop list), `PurchaseRequest` (`outletId` required FK, `budgetAmount`, `amount`, `currency` default `MMK`, `closedAt` on `CLOSED` or `WITHDRAWN`), `Receipt`, `ProposalPhoto`, `PurchaseRequestEvent`, `Notification`.

Map API numbers to `Decimal`. Before calling `checkVariance`, convert with `Number(value)` (or cents rounding inside the util). Never return `passwordHash`. Persist `currency` as `MMK` when the client omits it. Do not default to `USD`.

`prisma/seed.ts`: local demo users for each role (`operations@`, `boss@`, `finance@`, `purchasing@`, `admin@` `local.test`) plus outlets (Main Shop, Downtown, North Branch, South Branch). Not used in tests except explicitly.

## API versioning

`src/routes/v1/index.ts` mounts feature routers. Unversioned routes are only `/health`. Breaking changes go to `/api/v2`.

## Auth

`utils/password.ts`: `hashPassword` / `verifyPassword` via bcryptjs (cost 10).

`utils/jwt.ts`: payload `{ sub: userId, role }`. `signAccessToken` / `verifyAccessToken`. Throw `HttpError(401, "UNAUTHORIZED")` on bad/expired tokens. Do not put email or password in the token.

`services/auth.service.ts`:

- `login` — unknown email or bad password → same `401 INVALID_CREDENTIALS`; deactivated → `401 ACCOUNT_DISABLED`
- `getMe(userId)` — missing user → `401`
- There is **no** `register`. Create users in `users.service` via `POST /users` (`ADMIN` or `BOSS`)
- Change own password: `POST /users/me/password` `{ currentPassword, newPassword }` → 204; wrong current → `401 INVALID_CREDENTIALS`
- Admin/Boss set another user’s password: `POST /users/:id/password` `{ password }` → 204; self → 403

`middleware/authenticate.ts`:

- Read `Authorization: Bearer <token>`
- Missing/malformed → `401 UNAUTHORIZED`
- Verify JWT, then `assertActiveUser()` (deactivated → `401 ACCOUNT_DISABLED`)
- Set `req.userId` from the token `sub`. Set `req.role` from the database row `assertActiveUser()` returns. Do not authorize with the token’s `role` claim.

Augment `Express.Request` with `userId?: string` and `role?: Role`.

## Validation

`middleware/validate.ts`: `validationResult`; if not empty, `HttpError(422, "VALIDATION_ERROR", result.array())`.

Auth validators: login `email` + `password` notEmpty. User-create validators live with `POST /users` (`name` notEmpty, `email` isEmail, `password` min 8, `role` in enum). Own-password: `currentPassword` + `newPassword` min 8. Admin reset: `password` min 8. No register validators.

Purchase validators: `title` notEmpty, `budgetAmount` isFloat `{ min: 0 }`, `outletId` required active shop, review `decision` isIn `APPROVE|REJECT`. Refuse: `note` required. Receipt log is **not** JSON: do **not** validate `receiptUrl` as `isURL`. For `POST .../receipt`, parse **multipart** (`multer`): field `amount` (`isFloat { min: 0 }`) and file field `receipt` **1–5** times. For `POST .../proposal-photos`: file field `photo` **1–5** times (no amount). Reject 0 or more than 5 files, non-image MIME, or size > 5 MB with `422 VALIDATION_ERROR`. Accept `image/jpeg`, `image/png`, `image/webp`. Download names come from the title slug, never the device filename.

Controllers use `matchedData(req)`. No business rules in controllers.

## Errors

`HttpError(statusCode, code, details?)`. Handler:

- `HttpError` → that status; `message` from a small English map of `code`
- JSON parse SyntaxError → 400 `BAD_REQUEST`
- unknown → 500 `INTERNAL_ERROR` (log original; do not send stack)

## Purchase-request service (status machine)

Server owns transitions via `src/domain/purchase-fsm.ts`. Do not trust a client-supplied `status`. Display labels via `src/domain/display-status.ts` (`DRAFT` / `NEEDS_REVISE` for `SUBMITTED`; variance ack labels; `WITHDRAWN`).

| Action | From | To |
| --- | --- | --- |
| Operation Manager create | — | `SUBMITTED` (schema default) |
| Operation Manager submit | `SUBMITTED` | `PENDING_BOSS` |
| Operation Manager withdraw | `SUBMITTED` (Needs revise: prior `SUBMIT`) | `WITHDRAWN` |
| Boss approve | `PENDING_BOSS` | `PENDING_FINANCE` |
| Boss reject | `PENDING_BOSS` | `SUBMITTED` |
| Finance approve | `PENDING_FINANCE` | `APPROVED_READY` |
| Finance reject | `PENDING_FINANCE` | `SUBMITTED` |
| Purchasing refuse | `APPROVED_READY` | `SUBMITTED` |
| Purchasing log receipt | `APPROVED_READY` | variance result |
| Variance within | via `RECEIPT_LOGGED` / `VARIANCE_REVIEW` | `CLOSED` |
| Variance over | via `RECEIPT_LOGGED` / `VARIANCE_REVIEW` | stay `VARIANCE_REVIEW` (keep amount + receipts) |
| Boss / Finance variance ack | `VARIANCE_REVIEW` (over) | stay until both acked, then `CLOSED` |

There is **no** `PENDING_MANAGER`, `MANUAL_REVIEW`, or `manual-review` endpoint.

Purchasing `POST .../receipt` (multipart): persist one `amount` plus **1–5** photos (file field `receipt` repeated). 0 or >5 files → `422`. Store each file via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket) with an unguessable filename. Persist a `Receipt` row (`sortOrder` 1–5). Public JSON `receipts[]` uses `/api/v1/purchase-requests/:id/receipts/:receiptId/file`.

Operation Manager `POST .../proposal-photos` (multipart field `photo` 1–5): owner + `SUBMITTED` only. Replaces previous set. Same store as receipts. Public JSON `proposalPhotos[]`. Kept through variance review and close.

```ts
const result = checkVariance({
  budgetAmount: Number(row.budgetAmount),
  amount: Number(amount),
})
// WITHIN_BUDGET → CLOSED
// OVER_BUDGET → stay VARIANCE_REVIEW (keep amount + receipts; dual Acknowledge)
```

Do not persist a typed URL. Do not put files in `public/`. Do not expose a public bucket URL. File GETs stream stored bytes to anyone who can read the request.

`src/services/file-store.ts`: save + delete + async stream for `receipt` | `proposal` | `avatar`. Gitignore `uploads/`. Tests use `FILE_STORAGE=local` and temp dirs.

Wrong-status transitions → `409 ILLEGAL_TRANSITION`. Missing id → `404 NOT_FOUND`. Withdraw without prior `SUBMIT` → `409`.

Queues filter by status:

- boss: `PENDING_BOSS`
- finance: `PENDING_FINANCE`
- purchasing: `APPROVED_READY`
- operations: `SUBMITTED` for the owning Operation Manager

GET list and `:id`: any authenticated role may read. Mutations stay role- and owner-gated. Include `events` oldest-first. Set `closedAt` when the request first reaches `CLOSED` or `WITHDRAWN`. Do not post a ledger row.

Reports: open requests plus `CLOSED` / `WITHDRAWN` in `from`/`to` (max 366 days, by `closedAt`). Ongoing excludes both terminals. Closed-purchases card counts `CLOSED` only. Snapshot cells from `src/domain/report-snapshot.ts`. Item includes `createdAt` (Date column). CSV columns: `date`, `description`, `outlet`, actor cells, `status` (`displayStatus`).

CSV: `GET /api/v1/purchase-requests/export` and `GET /api/v1/reports/export` — any authenticated user, UTF-8 BOM, Yangon date+time strings, amounts `MMK`. Prefix formula-looking cells.

Response `purchaseRequest` includes `submitterName`, `outletId`, `outletName`, `receipts[]`, `proposalPhotos[]`, `displayStatus`. No cash accounts or ledger models.
