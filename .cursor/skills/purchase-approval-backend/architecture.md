# Architecture

## Boot

`src/server.ts` loads env, then `app.listen(env.PORT)`.

`src/app.ts` exports `createApp()` used by tests:

1. `helmet()`
2. `express.json()` (JSON routes only; multer reads multipart on the receipt route)
3. `cors({ origin: env.CORS_ORIGIN })`
4. `GET /health` → `{ status: "ok" }`
5. `app.use("/api/v1", v1Router)`
6. `notFound` (404 `NOT_FOUND`)
7. `errorHandler` (4-arg)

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
  PENDING_MANAGER
  PENDING_BOSS
  APPROVED
  PURCHASED
  PENDING_FINANCE_REVIEW
  RECONCILED
  REJECTED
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
  estimatedBudget Decimal                @db.Decimal(12, 2)
  actualCost      Decimal?               @db.Decimal(12, 2)
  currency        String                 @default("MMK")
  status          PurchaseRequestStatus  @default(PENDING_MANAGER)
  receiptUrl          String?
  receiptMimeType     String?
  receiptOriginalName String?
  reviewerNote    String?
  requester       User                   @relation(fields: [requesterId], references: [id])
  requesterId     String
  createdAt       DateTime               @default(now())
  updatedAt       DateTime               @updatedAt
  closedAt        DateTime?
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

- `register` — email exists → `409 EMAIL_TAKEN`; else hash, create `BUYER`, return `{ user, accessToken }`
- `login` — unknown email or bad password → same `401 INVALID_CREDENTIALS`
- `getMe(userId)` — missing user → `401`

`middleware/authenticate.ts`:

- Read `Authorization: Bearer <token>`
- Missing/malformed → `401 UNAUTHORIZED`
- Verify JWT, set `req.userId` and `req.role`, `next()`

Augment `Express.Request` with `userId?: string` and `role?: Role`.

## Validation

`middleware/validate.ts`: `validationResult`; if not empty, `HttpError(422, "VALIDATION_ERROR", result.array())`.

Auth validators: register `name` notEmpty, `email` isEmail, `password` min 8; login `email` + `password` notEmpty.

Purchase validators: `title` notEmpty, `estimatedBudget` isFloat `{ min: 0 }`, review `decision` isIn `APPROVE|REJECT`. Receipt log is **not** JSON: do **not** validate `receiptUrl` as `isURL`. For `POST .../receipt`, parse **multipart** (`multer`): field `amount` (`isFloat { min: 0 }`) and file field `receipt`. Reject missing file, non-image MIME, or size > 5 MB with `422 VALIDATION_ERROR`. Accept `image/jpeg`, `image/png`, `image/webp`.

When implementing the Next.js product spec instead of this Express host, use `request.formData()` in the Route Handler and `src/server/receipt-storage.ts` — same contract, no multer.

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
| Buyer create / resubmit rejected | — / `REJECTED` | `PENDING_MANAGER` |
| Manager approve | `PENDING_MANAGER` | `PENDING_BOSS` |
| Manager reject | `PENDING_MANAGER` | `REJECTED` |
| Boss approve | `PENDING_BOSS` | `APPROVED` |
| Boss reject | `PENDING_BOSS` | `REJECTED` |
| Buyer log receipt | `APPROVED` | variance result |
| Finance Manager close | `PENDING_FINANCE_REVIEW` | `RECONCILED` |

Buyer `POST .../receipt` (multipart): persist `actualCost` from `amount`, store the photo via `FILE_STORAGE` (`local` → `uploads/receipts/`; `supabase` → private bucket) with an unguessable filename, set `receiptUrl` to `/api/v1/purchase-requests/:id/receipt-file`, set `receiptMimeType` and `receiptOriginalName`, then:

```ts
const result = checkFinanceVariance({
  estimatedBudget: Number(row.estimatedBudget),
  actualCost: Number(amount),
})
// WITHIN_BUDGET → RECONCILED
// OVER_BUDGET → PENDING_FINANCE_REVIEW
```

Do not persist a buyer-typed URL. Do not put files in `public/`. Do not expose a public bucket URL. `GET .../receipt-file` streams the stored bytes (`Content-Type` from `receiptMimeType`) to anyone who can read the request.

`src/services/file-store.ts` plus thin `receipt-storage.ts` / `avatar-storage.ts`: save + delete + async stream. Gitignore `uploads/` (keep `.gitkeep` if useful). Tests use `FILE_STORAGE=local` and temp dirs (`UPLOADS_DIR` / `AVATARS_DIR`).

Wrong-status transitions → `409 CONFLICT`. Missing id → `404 NOT_FOUND`.

Queues filter by status:

- manager: `PENDING_MANAGER`
- boss: `PENDING_BOSS`
- buyer: `APPROVED`
- finance: `PURCHASED` **or** `PENDING_FINANCE_REVIEW` (include both). Endpoint is authorized to **`MANAGER`** (Finance Manager). **Preferred:** skip storing `PURCHASED`; go straight to `RECONCILED` or `PENDING_FINANCE_REVIEW`.

GET `:id`: requester **or** staff roles (`MANAGER|BOSS|BUYER`). Else `403`. Include `events` oldest-first (join actor name/role). Set `closedAt` when the request first reaches `RECONCILED` / `CLOSED`.

CSV: `GET /api/v1/purchase-requests/export` and `GET /api/v1/finance/reports/export` — any authenticated user, UTF-8 BOM, timestamps as ISO in the file **or** Yangon `YYYY-MM-DD HH:mm` (product spec: display Yangon date and time; prefer that in CSV). Amounts `MMK`.

Response `purchaseRequest` includes `requesterName` (join User.name).
