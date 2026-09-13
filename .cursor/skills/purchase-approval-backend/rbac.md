# Strict RBAC on every endpoint

Enforce strict Role-Based Access Control (RBAC) on every endpoint.

**Deny by default.** A route with neither `publicRoute` nor `authorize(...)` is a bug. Add an integration test that fails if a new `/api/v1` stack path is missing one of those middlewares.

## Public vs protected

Public (no JWT):

- `GET /health`
- `POST /api/v1/auth/login` (rate-limited)

There is **no** `POST /auth/register`. Everything else: `authenticate` then `authorize(...)`.

`GET /api/v1/auth/me` uses `authorize()` with **any** authenticated role (`BUYER`, `MANAGER`, `BOSS`, `ADMIN`).

## Middleware

`authorize(...allowed: Role[])`:

1. Requires `req.userId` and `req.role` already set by `authenticate` (else `401`)
2. If `req.role` not in `allowed` → `403 FORBIDDEN`
3. Else `next()`

Do not load the user from the database here (stateless). Role comes from the verified JWT. Password resets / role changes take effect on next login.

Optional `publicRoute` marker is unnecessary if public routes simply omit both middlewares — but then the "every endpoint" audit must treat the two public paths as an allow-list.

## Matrix

| Method | Path | Roles |
| --- | --- | --- |
| POST | `/api/v1/auth/login` | public |
| GET | `/api/v1/auth/me` | any authenticated |
| GET | `/api/v1/users` | `ADMIN` or `BOSS` |
| POST | `/api/v1/users` | `ADMIN` or `BOSS` |
| PATCH | `/api/v1/users/:id` | `ADMIN` or `BOSS` |
| POST | `/api/v1/users/me/password` | any authenticated |
| POST | `/api/v1/users/:id/password` | `ADMIN` or `BOSS` |
| POST | `/api/v1/purchase-requests` | `BUYER` |
| GET | `/api/v1/purchase-requests/:id` | any authenticated (service still 403 if not owner/staff) |
| GET | `/api/v1/purchase-requests/export` | any authenticated |
| GET | `/api/v1/finance/reports` | any authenticated |
| GET | `/api/v1/finance/reports/export` | any authenticated |
| GET | `/api/v1/queues/manager` | `MANAGER` |
| GET | `/api/v1/queues/boss` | `BOSS` |
| GET | `/api/v1/queues/buyer` | `BUYER` |
| GET | `/api/v1/queues/finance` | `MANAGER` (Finance Manager over-budget list) |
| POST | `/api/v1/purchase-requests/:id/manager-review` | `MANAGER` |
| POST | `/api/v1/purchase-requests/:id/boss-review` | `BOSS` |
| POST | `/api/v1/purchase-requests/:id/receipt` | `BUYER` (multipart `amount` + `receipt` 1–5 times) |
| GET | `/api/v1/purchase-requests/:id/receipts/:receiptId/file` | any authenticated (service still 403 if not owner/staff) |
| POST | `/api/v1/purchase-requests/:id/manual-review` | `MANAGER` |

Wrong role → **403**, not 404 (do not hide existence via 404 unless the user later asks). Missing/invalid token → **401**.

Wire like:

```ts
router.get(
  "/queues/manager",
  authenticate,
  authorize("MANAGER"),
  queuesController.manager,
)
```

Buyers cannot hit manager/boss queues. **`MANAGER` is the Finance Manager** and may hit both `/queues/manager` and `/queues/finance`. **`ADMIN` or `BOSS`** may hit `/users` (the only way to add accounts). Admin cannot hit manager-review or boss-review (403). Ignore a client-supplied `role` on login. Do not add public register or email invites.
