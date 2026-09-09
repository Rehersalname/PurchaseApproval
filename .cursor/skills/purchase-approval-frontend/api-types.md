# Strict TypeScript interfaces for all API payloads

Single module: `src/types/api.ts`. Export interfaces (and string-literal unions). Do not duplicate shapes inline in hooks or components. Do not use `any`, `Record<string, any>`, or untyped `json()`.

Error envelope (all failures), matching the backend starter:

```ts
export interface ApiErrorBody {
  error: {
    code: string
    message: string
    details?: ApiErrorDetail[]
  }
}

export interface ApiErrorDetail {
  field?: string
  message: string
}
```

`ApiError` class: `status: number`, `code?: string`, `message: string`.

## Auth

```ts
export type Role = "BUYER" | "MANAGER" | "BOSS" | "ADMIN"

export interface User {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
}

export interface RegisterRequest {
  name: string
  email: string
  password: string
}

export interface LoginRequest {
  email: string
  password: string
}

export interface AuthResponse {
  user: User
  accessToken: string
}

export interface MeResponse {
  user: User
}
```

## Purchase requests

Statuses follow the Purchase Approval & Finance workflow:

| Status | Meaning |
| --- | --- |
| `PENDING_MANAGER` | Buyer submitted / resubmitted; Finance Manager first-line queue |
| `PENDING_BOSS` | Manager approved; boss queue |
| `APPROVED` | Boss approved; ready to buy; buyer queue |
| `PURCHASED` | Buyer logged purchase + receipt; finance variance |
| `PENDING_FINANCE_REVIEW` | Over budget; Finance Manager (`MANAGER`) manual queue |
| `RECONCILED` | Closed |
| `REJECTED` | Manager or boss rejected (buyer may resubmit) |

```ts
export type PurchaseRequestStatus =
  | "PENDING_MANAGER"
  | "PENDING_BOSS"
  | "APPROVED"
  | "PURCHASED"
  | "PENDING_FINANCE_REVIEW"
  | "RECONCILED"
  | "REJECTED"

export type QueueName = "manager" | "boss" | "buyer" | "finance"

export interface PurchaseRequest {
  id: string
  title: string
  description: string
  estimatedBudget: number
  actualCost: number | null
  /** ISO 4217. v1 default and only operating currency: `MMK` (Myanmar Kyat). */
  currency: string
  status: PurchaseRequestStatus
  receiptUrl: string | null
  receiptMimeType: string | null
  receiptOriginalName: string | null
  requesterId: string
  requesterName: string
  reviewerNote: string | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
  events?: PurchaseRequestEvent[]
}

export interface PurchaseRequestEvent {
  id: string
  event: string
  fromStatus: PurchaseRequestStatus
  toStatus: PurchaseRequestStatus
  note: string | null
  createdAt: string
  actorId: string | null
  actorName: string
  actorRole: Role | "SYSTEM"
}

export interface PurchaseRequestListResponse {
  items: PurchaseRequest[]
}

export interface PurchaseRequestResponse {
  purchaseRequest: PurchaseRequest
}

export interface CreatePurchaseRequestBody {
  title: string
  description: string
  estimatedBudget: number
  /** Defaults to `MMK` if omitted. Do not default to `USD`. */
  currency?: string
}

export interface ReviewDecisionBody {
  decision: "APPROVE" | "REJECT"
  note?: string
}

/** Receipt log is multipart, not JSON. Do not POST a typed receipt URL. */
export interface LogReceiptFormFields {
  amount: number
  receipt: File
}

export interface FinanceCloseBody {
  note?: string
}

export interface CreateUserBody {
  name: string
  email: string
  password: string
  role: Role
}

export interface PatchUserBody {
  name?: string
  role?: Role
  isActive?: boolean
}
```

Do not invent extra payload fields. If the backend adds one, update this file first.

## HTTP contract

Prefix: **`/api/v1`**.

```
POST /api/v1/auth/register
POST /api/v1/auth/login
GET  /api/v1/auth/me

POST /api/v1/purchase-requests
GET  /api/v1/purchase-requests/:id
GET  /api/v1/purchase-requests/export   CSV; same filters as list; any authenticated
GET  /api/v1/finance/reports/export     CSV; from/to; any authenticated

GET  /api/v1/queues/manager
GET  /api/v1/queues/boss
GET  /api/v1/queues/buyer
GET  /api/v1/queues/finance

POST /api/v1/purchase-requests/:id/manager-review
POST /api/v1/purchase-requests/:id/boss-review
POST /api/v1/purchase-requests/:id/receipt   multipart: amount + file field receipt
GET  /api/v1/purchase-requests/:id/receipt-file   streams stored image (Bearer)
POST /api/v1/purchase-requests/:id/finance-review
```

`POST .../receipt` is **multipart/form-data** (`amount` text field + `receipt` file). Do not send JSON `{ receiptUrl }`. After success, `receiptUrl` on the request is the authenticated GET path above.

Typed helpers (signatures, not implementations):

```ts
api.get<MeResponse>("/api/v1/auth/me")
api.get<PurchaseRequestListResponse>("/api/v1/queues/manager")
api.post<AuthResponse, LoginRequest>("/api/v1/auth/login", body)
api.post<PurchaseRequestResponse, ReviewDecisionBody>(
  `/api/v1/purchase-requests/${id}/manager-review`,
  body,
)
api.postForm<PurchaseRequestResponse>(
  `/api/v1/purchase-requests/${id}/receipt`,
  formData,
)
api.getBlob(`/api/v1/purchase-requests/${id}/receipt-file`)
api.getBlob("/api/v1/purchase-requests/export")
```

`GET :id` includes `events` (oldest first) for the History timeline. Format every timestamp with `formatYangon` (`Asia/Yangon`, date and time).

List endpoints return `{ items }`. Mutations return `{ purchaseRequest }`. Auth returns `{ user, accessToken }` except `/me` (`{ user }`).

Finance queue `GET /api/v1/queues/finance` is gated to **`MANAGER`** (Finance Manager). It includes both `PURCHASED` (variance pending) and `PENDING_FINANCE_REVIEW` (manual). Do not add a `FINANCE` role. The UI may group them; do not split the type.

## Query keys

`src/features/queues/query-keys.ts`:

```ts
export const queryKeys = {
  auth: {
    all: ["auth"] as const,
    me: ["auth", "me"] as const,
  },
  queues: {
    all: ["queues"] as const,
    byName: (name: QueueName) => ["queues", name] as const,
  },
  purchaseRequests: {
    all: ["purchase-requests"] as const,
    detail: (id: string) => ["purchase-requests", id] as const,
  },
} as const
```

After a review/receipt/finance mutation, invalidate `queryKeys.queues.all` and the detail key.
