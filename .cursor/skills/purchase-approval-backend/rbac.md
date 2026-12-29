# Strict RBAC on every endpoint

Enforce strict Role-Based Access Control (RBAC) on every endpoint.

**Deny by default.** A route with neither `publicRoute` nor `authorize(...)` is a bug. Add an integration test that fails if a new `/api/v1` stack path is missing one of those middlewares.

## Public vs protected

Public (no JWT):

- `GET /health`
- `POST /api/v1/auth/login` (rate-limited)

There is **no** `POST /auth/register`. Everything else: `authenticate` then `authorize(...)`.

`GET /api/v1/auth/me` uses `authorize()` with **any** authenticated role (`OPERATION_MANAGER`, `BOSS`, `FINANCE_MANAGER`, `PURCHASING`, `ADMIN`).

## Middleware

`authorize(...allowed: Role[])`:

1. Requires `req.userId` and `req.role` already set by `authenticate` (else `401`)
2. If `req.role` not in `allowed` → `403 FORBIDDEN`
3. Else `next()`

`authorize` itself does not query the database. `authenticate` already reloads `isActive` and `role` on every request. Role changes apply on the next request. Password changes do not revoke an existing token.

Optional `publicRoute` marker is unnecessary if public routes simply omit both middlewares — but then the "every endpoint" audit must treat the two public paths as an allow-list.

## Matrix

| Method | Path | Roles |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | public |
| GET | `/api/v1/auth/me` | any authenticated |
| GET | `/api/v1/users` | `ADMIN` or `BOSS` |
| POST | `/api/v1/users` | `ADMIN` or `BOSS` |
| PATCH | `/api/v1/users/:id` | `ADMIN` or `BOSS` |
| DELETE | `/api/v1/users/:id` | `ADMIN` or `BOSS` |
| POST | `/api/v1/users/me/password` | any authenticated |
| POST | `/api/v1/users/:id/password` | `ADMIN` or `BOSS` |
| POST | `/api/v1/users/me/avatar` | any authenticated (own photo) |
| DELETE | `/api/v1/users/me/avatar` | any authenticated |
| GET | `/api/v1/users/:id/avatar-file` | any authenticated |
| GET | `/api/v1/notifications` | any authenticated |
| POST | `/api/v1/notifications/:id/read` | any authenticated (own row) |
| GET | `/api/v1/purchase-requests` | any authenticated |
| POST | `/api/v1/purchase-requests` | `OPERATION_MANAGER` |
| GET | `/api/v1/purchase-requests/:id` | any authenticated |
| PATCH | `/api/v1/purchase-requests/:id` | `OPERATION_MANAGER` (owner, `SUBMITTED`) |
| POST | `/api/v1/purchase-requests/:id/submit` | `OPERATION_MANAGER` (owner) |
| POST | `/api/v1/purchase-requests/:id/withdraw` | `OPERATION_MANAGER` (owner, Needs revise) |
| GET | `/api/v1/purchase-requests/export` | any authenticated |
| GET | `/api/v1/outlets` | any authenticated |
| GET | `/api/v1/reports` | any authenticated |
| GET | `/api/v1/reports/export` | any authenticated |
| GET | `/api/v1/queues/boss` | `BOSS` |
| GET | `/api/v1/queues/finance` | `FINANCE_MANAGER` |
| GET | `/api/v1/queues/purchasing` | `PURCHASING` |
| GET | `/api/v1/queues/operations` | `OPERATION_MANAGER` |
| POST | `/api/v1/purchase-requests/:id/boss-review` | `BOSS` |
| POST | `/api/v1/purchase-requests/:id/finance-review` | `FINANCE_MANAGER` |
| POST | `/api/v1/purchase-requests/:id/refuse` | `PURCHASING` (`{ note }` required) |
| POST | `/api/v1/purchase-requests/:id/receipt` | `PURCHASING` (multipart `amount` + `receipt` 1–5 times) |
| GET | `/api/v1/purchase-requests/:id/receipts/:receiptId/file` | any authenticated |
| POST | `/api/v1/purchase-requests/:id/proposal-photos` | `OPERATION_MANAGER` (owner, `SUBMITTED`; multipart `photo` 1–5 times) |
| GET | `/api/v1/purchase-requests/:id/proposal-photos/:photoId/file` | any authenticated |

Wrong role → **403**, not 404 (do not hide existence via 404 unless the user later asks). Missing/invalid token → **401**.

Wire like:

```ts
router.get(
  "/queues/boss",
  authenticate,
  authorize("BOSS"),
  queuesController.boss,
)
```

There is **no** `/queues/manager` or `/queues/manual`. **`ADMIN` or `BOSS`** may hit `/users` (the only way to add accounts). Admin cannot hit boss-review, finance-review, receipt, or refuse (403). Ignore a client-supplied `role` on login. Do not add public register or email invites.
