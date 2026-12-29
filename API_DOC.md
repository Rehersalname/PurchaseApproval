# API

Express API at `http://localhost:3000`. Versioned JSON under `/api/v1`. Copy is English only. Amounts are **MMK**. Timestamps on JSON are UTC ISO-8601 (`Z`). CSV datetimes use **Asia/Yangon**.

CORS is locked to `CORS_ORIGIN` (local SPA: `http://localhost:5173`).

## Conventions

| | |
| --- | --- |
| Auth | `Authorization: Bearer <JWT>` except `POST /auth/login` and `GET /health` |
| JWT | Payload `{ sub, role }`. Default expiry `1d`. Role is not refreshed until a new login. |
| JSON | `Content-Type: application/json` |
| Multipart | `multipart/form-data` for receipt (`amount` + file field `receipt` 1–5 times), proposal photos (file field `photo` 1–5 times), and avatar (`avatar`) |
| Files | JPEG, PNG, or WebP, max **5 MB** each. Max **5** receipt or proposal photos per request. Fetch file URLs with the same Bearer token. |
| Lists | Cursor-paginated `{ items, nextCursor }`. `limit` default 50, max 100. Reports are a required date period, not a cursor page. |

Roles: `OPERATION_MANAGER` \| `BOSS` \| `FINANCE_MANAGER` \| `PURCHASING` \| `ADMIN`. No public register. Admin or Boss create users via `POST /users`. No email invites.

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
| 409 | `EMAIL_TAKEN`, `ILLEGAL_TRANSITION`, `LAST_ADMIN`, `USER_HAS_HISTORY` |
| 422 | `VALIDATION_ERROR`, `PERIOD_TOO_LONG`, `EXPORT_TOO_LARGE` |
| 429 | `TOO_MANY_REQUESTS` (login burst) |
| 500 | `INTERNAL_ERROR` |

Wrong or missing token → **401**. Authenticated but wrong role → **403**. Illegal FSM / lost compare-and-swap race → **409** `ILLEGAL_TRANSITION`.

### Health

`GET /health` → no auth. Runs `SELECT 1` against Postgres. `200` `{ "status": "ok" }` when reachable; `503` `{ "status": "unavailable" }` when not.

---

## Auth

| Method | Path | Access | Body / notes |
| --- | --- | --- | --- |
| POST | `/api/v1/auth/login` | Public | `{ email, password }`. `200` `{ user, accessToken }`. Rate-limited → `429 TOO_MANY_REQUESTS`. No public register. |
| GET | `/api/v1/auth/me` | Any | `200` `{ user }` |

`user`: `{ id, name, email, role, isActive, avatarUrl }`. `avatarUrl` is `/api/v1/users/:id/avatar-file` or `null`. Password hash is never returned.

---

## Users

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/users` | `ADMIN`, `BOSS` | `{ items, nextCursor }` plus `createdAt` on each row. `limit` default 50, max 100 |
| POST | `/api/v1/users` | `ADMIN`, `BOSS` | `{ name, email, password, role }` → `201` `{ user }` |
| PATCH | `/api/v1/users/:id` | `ADMIN`, `BOSS` | Optional `{ name, role, isActive }`. Cannot change own role or deactivate self. Last active Admin deactivate or role change → `409 LAST_ADMIN` |
| DELETE | `/api/v1/users/:id` | `ADMIN`, `BOSS` | `204`. Not self. Last active Admin → `409 LAST_ADMIN`. Submitted requests or history events → `409 USER_HAS_HISTORY` |
| POST | `/api/v1/users/me/password` | Any | `{ currentPassword, newPassword }` → `204`. Wrong current → `401 INVALID_CREDENTIALS` |
| POST | `/api/v1/users/:id/password` | `ADMIN`, `BOSS` | `{ password }` → `204`. Self → `403` |
| POST | `/api/v1/users/me/avatar` | Any | Multipart field `avatar`. `200` `{ user }` |
| DELETE | `/api/v1/users/me/avatar` | Any | `204` empty body |
| GET | `/api/v1/users/:id/avatar-file` | Any | Image stream. `404` if none |

---

## Outlets

Active shops the Operation Manager picks when creating or revising a request. Seeded: Main Shop, Downtown, North Branch, South Branch. No admin CRUD in v1.

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/outlets` | Any | `{ items: [{ id, name, isActive }] }` — active only, name ascending |

---

## Purchase requests

Statuses: `SUBMITTED` → `PENDING_BOSS` → `PENDING_FINANCE` → `APPROVED_READY` → `RECEIPT_LOGGED` → `VARIANCE_REVIEW` → `CLOSED`. Reject or purchasing refuse returns to `SUBMITTED`. Over-budget after receipt stays in `VARIANCE_REVIEW` until Boss and Finance Manager both acknowledge, then `CLOSED`. There is no persisted `REJECTED`.

`GET /` and `GET /export` query: `status`, `submitterId`, `createdFrom`, `createdTo`, `updatedFrom`, `updatedTo`, `closedFrom`, `closedTo` (ISO datetimes). List also accepts `limit` (1–100, default 50) and opaque `cursor`. Invalid `status` → `422`. Export ignores `limit`/`cursor` and returns `422 EXPORT_TOO_LARGE` if more than 5000 matching rows.

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/purchase-requests` | Any | `{ items, nextCursor, actionableCount }` (no `events`) |
| GET | `/api/v1/purchase-requests/export` | Any | CSV `purchase-requests.csv`, UTF-8 BOM. Same filters as list |
| POST | `/api/v1/purchase-requests` | `OPERATION_MANAGER` | `{ title, budgetAmount, outletId, description?, currency?, submit? }`. Currency default/`only` `MMK`. `outletId` required (active shop). `submit: true` also runs `SUBMIT`. `201` `{ purchaseRequest }` |
| GET | `/api/v1/purchase-requests/:id` | Any | `{ purchaseRequest }` including `events` oldest-first |
| PATCH | `/api/v1/purchase-requests/:id` | `OPERATION_MANAGER` (owner) | Only while `SUBMITTED`. Optional title, description, budgetAmount, currency, outletId |
| POST | `/api/v1/purchase-requests/:id/submit` | `OPERATION_MANAGER` (owner) | `SUBMITTED` → `PENDING_BOSS` |
| POST | `/api/v1/purchase-requests/:id/withdraw` | `OPERATION_MANAGER` (owner) | Needs revise only (`SUBMITTED` + prior `SUBMIT`) → `WITHDRAWN` |
| POST | `/api/v1/purchase-requests/:id/boss-review` | `BOSS` | `{ decision: "APPROVE" \| "REJECT", note? }` |
| POST | `/api/v1/purchase-requests/:id/finance-review` | `FINANCE_MANAGER` | Same body as boss-review |
| POST | `/api/v1/purchase-requests/:id/refuse` | `PURCHASING` | `{ note }` required. `APPROVED_READY` → `SUBMITTED`. Empty note → `422`. Notifies Operation Manager to revise and restart |
| POST | `/api/v1/purchase-requests/:id/receipt` | `PURCHASING` | Multipart `amount` + file field `receipt` **1–5** times. `APPROVED_READY` only. Runs variance in one call: within budget → `CLOSED`; over → stay `VARIANCE_REVIEW` (keeps amount and receipts). JSON includes `displayStatus`, `varianceResult`, Boss/Finance ack fields |
| POST | `/api/v1/purchase-requests/:id/variance-acknowledge` | `BOSS` or `FINANCE_MANAGER` | `{ note }` required. Over-budget `VARIANCE_REVIEW` only. Either order. Both acks → `CLOSED`. Duplicate ack → `409` |
| GET | `/api/v1/purchase-requests/:id/receipts/:receiptId/file` | Any | Image stream for that receipt. `404` if none |
| POST | `/api/v1/purchase-requests/:id/proposal-photos` | `OPERATION_MANAGER` (owner, `SUBMITTED`) | Multipart file field `photo` **1–5** times. Replaces previous proposal photos. `200` `{ purchaseRequest }` |
| GET | `/api/v1/purchase-requests/:id/proposal-photos/:photoId/file` | Any | Image stream for that proposal photo. `404` if none |

Mutations (except GET) return `{ purchaseRequest }`. Closing a request does not post a ledger row.

`purchaseRequest` fields: `id`, `submitterId`, `submitterName`, `outletId`, `outletName`, `title`, `description`, `budgetAmount`, `amount` (null until receipt), `currency`, `receipts`, `proposalPhotos`, `status`, `displayStatus`, `reviewerNote`, `createdAt`, `updatedAt`, `closedAt`. While `status` is `SUBMITTED`, `displayStatus` is `DRAFT` (never submitted) or `NEEDS_REVISE` (after reject/refuse). `WITHDRAWN` is terminal after OM withdraw. Over-budget variance also uses acknowledgment display codes.

`receipts[]`: `{ id, url, mimeType, downloadName, sortOrder }` (`url` is `/api/v1/purchase-requests/:id/receipts/:receiptId/file`). Empty until Purchasing logs. `downloadName` is a safe ASCII title slug + `_001`…`_005` (or `receipt_<requestId>_001.jpg` when the title has no Latin letters). Device filenames are not returned.

`events` (detail only): `id`, `event`, `fromStatus`, `toStatus`, `note`, `createdAt`, `actorId`, `actorName`, `actorRole` (`SYSTEM` if no user), `actorAvatarUrl`.

---

## Queues

All return `{ items, nextCursor }` (same list shape as purchase requests, including `actionableCount`). `limit` / `cursor` as above.

| Method | Path | Access | Filter |
| --- | --- | --- | --- |
| GET | `/api/v1/queues/boss` | `BOSS` | `PENDING_BOSS` |
| GET | `/api/v1/queues/finance` | `FINANCE_MANAGER` | `PENDING_FINANCE` |
| GET | `/api/v1/queues/purchasing` | `PURCHASING` | `APPROVED_READY` |
| GET | `/api/v1/queues/operations` | `OPERATION_MANAGER` | Own `SUBMITTED` |

---

## Notifications

In-app only. Types: `RESUBMIT_REQUIRED`, `ACTION_REQUIRED`.

| Method | Path | Access | Notes |
| --- | --- | --- | --- |
| GET | `/api/v1/notifications` | Any | Current user’s `{ items, nextCursor, needsActionCount }`. Each item includes `needsAction` |
| POST | `/api/v1/notifications/:id/read` | Owner | `200` `{ notification }`. `404` if not yours |

Item: `{ id, type, purchaseRequestId, title, body, readAt, createdAt, needsAction }`. Badge uses `needsActionCount` (still needs this user’s action).

---

## Reports

Any authenticated role. Reports list **every open request** plus `CLOSED` rows whose `closedAt` is in the period. Required `from` / `to` (ISO). Span longer than 366 days → `422 PERIOD_TOO_LONG`. More than 5000 snapshot rows → `422 EXPORT_TOO_LARGE`. No cash / cash-equivalent / opening-balance / ledger APIs.

Actor cells are the last `SUBMIT` cycle: Operation Manager `DRAFT` \| `SUBMITTED` \| `REVISE`; Boss and Finance `null` \| `PENDING` \| `APPROVED` \| `REJECTED`; Purchasing `null` \| `PENDING` \| `LOGGED` \| `REFUSED`.

| Method | Path | Notes |
| --- | --- | --- |
| GET | `/api/v1/reports` | `{ items, totals }`. Item: `id`, `title`, `outletName`, `submitterName`, `status`, `operationManager`, `boss`, `finance`, `purchasing`, `createdAt`, plus budget/actual fields. Totals: `count`, `withinBudgetCount`, `overBudgetCount`, `ongoingCount` (open now), plus `totalActual` / `totalBudget` |
| GET | `/api/v1/reports/export` | CSV `reports.csv`, UTF-8 BOM. Same `from` / `to` |

CSV export columns: `date` (created, Yangon string), `description`, `outlet`, `operationManager`, `boss`, `financeManager`, `purchasing`, `status`. Empty string when that step has not started.
