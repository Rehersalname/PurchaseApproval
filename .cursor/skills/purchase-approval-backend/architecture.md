# Architecture

## Boot

`src/server.ts` loads env, then `app.listen(env.PORT)`.

`src/app.ts` exports `createApp()` used by tests:

1. `helmet()`
2. `express.json()` (JSON routes only; multer reads multipart on the receipt route)
3. `cors({ origin: env.CORS_ORIGIN })`
4. Production: `trust proxy` so login rate-limit sees the real client IP
5. `GET /health` → `{ status: "ok" }`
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
- `JWT_EXPIRES_IN`: default `1d`
- `CORS_ORIGIN`: non-empty
- `UPLOADS_DIR`: optional; default `uploads/receipts`. Tests must use a temp directory.
- `AVATARS_DIR`: optional; default `uploads/avatars`. Tests must use a temp directory.
- `FILE_STORAGE`: `local` (default) | `supabase`. Hosted demo uses `supabase`.
- `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`: required when `FILE_STORAGE=supabase`. API-only; never ship to the SPA.
- `SUPABASE_RECEIPTS_BUCKET` / `SUPABASE_AVATARS_BUCKET`: optional; defaults `receipts` / `avatars`.
- `DIRECT_URL`: optional; Prisma migrate against Supabase direct `:5432`. Local falls back to `DATABASE_URL`.

See [hosting.md](hosting.md) for Render Free vs later Starter (~$7) and why files never live on a Render disk.

## Prisma models

```prisma
enum Role {
  BUYER
  MANAGER
  BOSS
  ADMIN
}

enum PurchaseRequestStatus {
  SUBMITTED
  PENDING_MANAGER
  PENDING_BOSS
  APPROVED_READY
  RECEIPT_LOGGED
  FINANCE_REVIEW
  MANUAL_REVIEW
  CLOSED
}

model User {
  id           String   @id @default(cuid())
  name         String
  email        String   @unique
  passwordHash String
  role         Role     @default(BUYER)
  isActive     Boolean  @default(true)
  createdAt    DateTime @default(now())
  updatedAt    DateTime @updatedAt
  purchaseRequests PurchaseRequest[]
}

model PurchaseRequest {
  id              String                 @id @default(cuid())
  title           String
  description     String
  budgetAmount    Decimal                @db.Decimal(12, 2)
  amount          Decimal?               @db.Decimal(12, 2)
  currency        String                 @default("MMK")
  status          PurchaseRequestStatus  @default(SUBMITTED)
  reviewerNote    String?
  submitter       User                   @relation(fields: [submitterId], references: [id])
  submitterId     String
  receipts        Receipt[]
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt
  closedAt        DateTime?
}

model Receipt {
  id                String          @id @default(cuid())
  purchaseRequest   PurchaseRequest @relation(fields: [purchaseRequestId], references: [id])
  purchaseRequestId String
  storedName        String
  mimeType          String
  sortOrder         Int
  downloadName      String
}
```

Map API numbers to `Decimal`. Before calling `checkFinanceVariance`, convert with `Number(value)` (or cents rounding inside the util). Never return `passwordHash`. Persist `currency` as `MMK` when the client omits it. Do not default to `USD`.

`prisma/seed.ts` (optional): create one `BUYER`, one `MANAGER` (Finance Manager), one `BOSS`, one `ADMIN` for local demos. Not used in tests except explicitly. Never seed a `FINANCE` user.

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
- Set `req.userId` and `req.role` from the token, `next()`

Augment `Express.Request` with `userId?: string` and `role?: Role`.

## Validation

`middleware/validate.ts`: `validationResult`; if not empty, `HttpError(422, "VALIDATION_ERROR", result.array())`.

Auth validators: login `email` + `password` notEmpty. User-create validators live with `POST /users` (`name` notEmpty, `email` isEmail, `password` min 8, `role` in enum). Own-password: `currentPassword` + `newPassword` min 8. Admin reset: `password` min 8. No register validators.

Purchase validators: `title` notEmpty, `budgetAmount` isFloat `{ min: 0 }`, review `decision` isIn `APPROVE|REJECT`. Receipt log is **not** JSON: do **not** validate `receiptUrl` as `isURL`. For `POST .../receipt`, parse **multipart** (`multer`): field `amount` (`isFloat { min: 0 }`) and file field `receipt` **1–5** times. Reject 0 or more than 5 files, non-image MIME, or size > 5 MB with `422 VALIDATION_ERROR`. Accept `image/jpeg`, `image/png`, `image/webp`. Download names come from the title slug, never the device filename.

Controllers use `matchedData(req)`. No business rules in controllers.

## Errors

`HttpError(statusCode, code, details?)`. Handler:

- `HttpError` → that status; `message` from a small English map of `code`
- JSON parse SyntaxError → 400 `BAD_REQUEST`
- unknown → 500 `INTERNAL_ERROR` (log original; do not send stack)

## Purchase-request service (status machine)

Server owns transitions. Do not trust a client-supplied `status`.

| Action | From | To |
| --- | --- | --- |
| Buyer create / submit | `SUBMITTED` | `PENDING_MANAGER` |
| Manager approve | `PENDING_MANAGER` | `PENDING_BOSS` |
| Manager reject | `PENDING_MANAGER` | `SUBMITTED` |
| Boss approve | `PENDING_BOSS` | `APPROVED_READY` |
| Boss reject | `PENDING_BOSS` | `SUBMITTED` |
| Buyer log receipt | `APPROVED_READY` | variance result |
| Finance Manager close | `MANUAL_REVIEW` | `CLOSED` |

Buyer `POST .../receipt` (multipart): persist one `amount` plus **1–5** photos (file field `receipt` repeated). 0 or >5 files → `422`. Store each file via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket) with an unguessable filename. Persist a `Receipt` row (`sortOrder` 1–5). Public JSON `receipts[]` uses `/api/v1/purchase-requests/:id/receipts/:receiptId/file`. Download / `Content-Disposition` is a safe ASCII name from the title (or `receipt_<id>_001.jpg`). Never the device filename. Then:

```ts
const result = checkFinanceVariance({
  budgetAmount: Number(row.budgetAmount),
  amount: Number(amount),
})
// WITHIN_BUDGET → CLOSED
// OVER_BUDGET → MANUAL_REVIEW
```

Do not persist a buyer-typed URL. Do not put files in `public/`. Do not expose a public bucket URL. `GET .../receipts/:receiptId/file` streams the stored bytes (`Content-Type` from `mimeType`) to anyone who can read the request.

`src/services/file-store.ts` plus thin `receipt-storage.ts` / `avatar-storage.ts`: save + delete + async stream. Gitignore `uploads/` (keep `.gitkeep` if useful). Tests use `FILE_STORAGE=local` and temp dirs (`UPLOADS_DIR` / `AVATARS_DIR`).

Wrong-status transitions → `409 CONFLICT`. Missing id → `404 NOT_FOUND`.

Queues filter by status:

- manager: `PENDING_MANAGER`
- boss: `PENDING_BOSS`
- buyer: `APPROVED_READY`
- finance: `MANUAL_REVIEW`. Endpoint is authorized to **`MANAGER`** (Finance Manager).

GET `:id`: any authenticated role may read (spec: see all). Mutations stay role- and owner-gated. Include `events` oldest-first (join actor name/role). Set `closedAt` when the request first reaches `CLOSED`. Do not post a ledger row.

CSV: `GET /api/v1/purchase-requests/export` and `GET /api/v1/finance/reports/export` — any authenticated user, UTF-8 BOM, timestamps as ISO in the file **or** Yangon `YYYY-MM-DD HH:mm` (product spec: display Yangon date and time; prefer that in CSV). Amounts `MMK`. Prefix string cells that start with `= + - @` so spreadsheet apps do not treat them as formulas.

Response `purchaseRequest` includes `submitterName` (join User.name). No cash accounts or ledger models.
