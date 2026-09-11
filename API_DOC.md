# API

Express API at `http://localhost:3000`. Versioned JSON under `/api/v1`. Copy is English only. Amounts are **MMK**. Timestamps on JSON are UTC ISO-8601 (`Z`). CSV datetimes use **Asia/Yangon**.

CORS is locked to `CORS_ORIGIN` (local SPA: `http://localhost:5173`).

## Conventions

| | |
| --- | --- |
| Auth | `Authorization: Bearer <JWT>` except public routes and `GET /health` |
| JWT | Payload `{ sub, role }`. Default expiry `1d`. Role is not refreshed until a new login. |
| JSON | `Content-Type: application/json` |
| Multipart | `multipart/form-data` for receipt (`receipt` + `amount`) and avatar (`avatar`) |
| Files | JPEG, PNG, or WebP, max **5 MB**. Fetch file URLs with the same Bearer token. |
| Lists | Unpaginated `{ items: [...] }` |

Roles: `BUYER` \| `MANAGER` \| `BOSS` \| `ADMIN`. Public register always creates `BUYER`.

### Errors

```json
{ "error": { "code": "UNAUTHORIZED", "message": "Authentication required", "details": [] } }
```

`details` is present on validation failures (`[{ "path", "msg" }]`) and omitted on most other errors.

| Status | Code |
| --- | --- |
| 400 | `BAD_REQUEST` (malformed JSON) |
| 401 | `UNAUTHORIZED`, `INVALID_CREDENTIALS`, `ACCOUNT_DISABLED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `ILLEGAL_TRANSITION`, `LAST_ADMIN` |
| 422 | `VALIDATION_ERROR` |
| 500 | `INTERNAL_ERROR` |

Wrong or missing token → **401**. Authenticated but wrong role → **403**. Illegal FSM / lost compare-and-swap race → **409** `ILLEGAL_TRANSITION`.

### Health

`GET /health` → `200` `{ "status": "ok" }` (no auth).

---

## Auth

| Method | Path | Access | Body / notes |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/register` | Public | `{ name, email, password }` (password ≥ 8). Role ignored; always `BUYER`. `201` `{ user, accessToken }` |
| POST | `/api/v1/auth/login` | Public | `{ email, password }`. `200` `{ user, accessToken }` |
| GET | `/api/v1/auth/me` | Any | `200` `{ user }` |

`user`: `{ id, name, email, role, isActive, avatarUrl }`. `avatarUrl` is `/api/v1/users/:id/avatar-file` or `null`. Password hash is never returned.

---

## Users

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/users` | `ADMIN`, `BOSS` | `{ items }` plus `createdAt` on each row |
| POST | `/api/v1/users` | `ADMIN`, `BOSS` | `{ name, email, password, role }` → `201` `{ user }` |
| PATCH | `/api/v1/users/:id` | `ADMIN`, `BOSS` | Optional `{ name, role, isActive }`. Cannot change own role or deactivate self. Last active Admin → `409 LAST_ADMIN` |
| POST | `/api/v1/users/me/avatar` | Any | Multipart field `avatar`. `200` `{ user }` |
| DELETE | `/api/v1/users/me/avatar` | Any | `204` empty body |
| GET | `/api/v1/users/:id/avatar-file` | Any | Image stream. `404` if none |

---

## Purchase requests

Statuses: `SUBMITTED` → `PENDING_MANAGER` → `PENDING_BOSS` → `APPROVED_READY` → `RECEIPT_LOGGED` → `FINANCE_REVIEW` → `CLOSED`, or `FINANCE_REVIEW` → `MANUAL_REVIEW` → `CLOSED`. Reject returns to `SUBMITTED`. There is no persisted `REJECTED`.

`GET /` and `GET /export` query: `status`, `submitterId`, `createdFrom`, `createdTo`, `updatedFrom`, `updatedTo`, `closedFrom`, `closedTo` (ISO datetimes). Invalid `status` → `422`.

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/purchase-requests` | Any | `{ items }` (no `events`) |
| GET | `/api/v1/purchase-requests/export` | Any | CSV `purchase-requests.csv`, UTF-8 BOM. Same filters as list |
| POST | `/api/v1/purchase-requests` | `BUYER` | `{ title, budgetAmount, description?, currency?, submit? }`. Currency default/`only` `MMK`. `submit: true` also runs `SUBMIT`. `201` `{ purchaseRequest }` |
| GET | `/api/v1/purchase-requests/:id` | Any | `{ purchaseRequest }` including `events` oldest-first |
| PATCH | `/api/v1/purchase-requests/:id` | `BUYER` (owner) | Only while `SUBMITTED`. Optional title, description, budgetAmount, currency |
| POST | `/api/v1/purchase-requests/:id/submit` | `BUYER` (owner) | `SUBMITTED` → `PENDING_MANAGER` |
| POST | `/api/v1/purchase-requests/:id/manager-review` | `MANAGER` | `{ decision: "APPROVE" \| "REJECT", note? }` |
| POST | `/api/v1/purchase-requests/:id/boss-review` | `BOSS` | Same body as manager-review |
| POST | `/api/v1/purchase-requests/:id/receipt` | `BUYER` (owner) | Multipart `amount` + file `receipt`. `APPROVED_READY` only. Runs variance in one call: within budget → `CLOSED`; over → `MANUAL_REVIEW` |
| GET | `/api/v1/purchase-requests/:id/receipt-file` | Any | Image stream. `404` if none |
| POST | `/api/v1/purchase-requests/:id/manual-review` | `MANAGER` | `{ note }` required. `MANUAL_REVIEW` → `CLOSED` |

Mutations (except GET) return `{ purchaseRequest }`. First transition into `CLOSED` posts one ledger row (idempotent on `purchaseRequestId`) using actual `amount`.

`purchaseRequest` fields: `id`, `submitterId`, `submitterName`, `title`, `description`, `budgetAmount`, `amount` (null until receipt), `currency`, `receiptUrl`, `receiptMimeType`, `receiptOriginalName`, `status`, `reviewerNote`, `createdAt`, `updatedAt`, `closedAt`.

`events` (detail only): `id`, `event`, `fromStatus`, `toStatus`, `note`, `createdAt`, `actorId`, `actorName`, `actorRole` (`SYSTEM` if no user), `actorAvatarUrl`.

---

## Queues

All return `{ items }` (same list shape as purchase requests).

| Method | Path | Access | Filter |
| --- | --- | --- | --- |
| GET | `/api/v1/queues/manager` | `MANAGER` | `PENDING_MANAGER` |
| GET | `/api/v1/queues/boss` | `BOSS` | `PENDING_BOSS` |
| GET | `/api/v1/queues/buyer` | `BUYER` | Own `APPROVED_READY` |
| GET | `/api/v1/queues/finance` | `MANAGER` | `MANUAL_REVIEW` |

---

## Notifications

In-app only. Types: `RESUBMIT_REQUIRED`, `ACTION_REQUIRED`.

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/notifications` | Any | Current user’s `{ items }` |
| POST | `/api/v1/notifications/:id/read` | Owner | `200` `{ notification }`. `404` if not yours |

Item: `{ id, type, purchaseRequestId, title, body, readAt, createdAt }`.

---

## Finance

Any authenticated role. Reports read **ledger postings**, not `CLOSED` request rows. Optional `from` / `to` (ISO) filter ledger `occurredAt`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/finance/summary` | `{ cashBalance, cashEquivalentsBalance, combinedLiquidity }` (opening + ledger) |
| GET | `/api/v1/finance/ledger` | `{ items }`: `id`, `purchaseRequestId`, `title`, `debitAccount`, `creditAccount`, `amount`, `occurredAt`, `description` |
| GET | `/api/v1/finance/reports` | `{ items, totals }`. Item: `id`, `title`, `submitterName`, `budgetAmount`, `amount`, `varianceAmount`, `withinBudget`, `currency`, `closedAt`. Totals: `count`, `totalActual`, `totalBudget`, `overBudgetCount` |
| GET | `/api/v1/finance/reports/export` | CSV `finance-report.csv`, UTF-8 BOM. Same `from` / `to` |
| GET | `/api/v1/finance/accounts` | `{ items }`: `id`, `name`, `kind` (`CASH` \| `CASH_EQUIVALENT`), `isDefaultCash`, `openingBalance` |
| PATCH | `/api/v1/finance/accounts/:id` | `{ openingBalance }` ≥ 0 → `{ financialAccount }` |

CSV export columns: `id`, `title`, `submitterName`, `budgetAmountMMK`, `amountMMK`, `varianceAmountMMK`, `withinBudget` (`yes`/`no`), `currency`, `closedAt`.
