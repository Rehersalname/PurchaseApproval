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

Statuses follow `PROJECT_SPEC.md` (approval only, no cash ledger):

| Status | Meaning |
| --- | --- |
| `SUBMITTED` | Draft or after reject; Buyer may edit/submit |
| `PENDING_MANAGER` | Submitted; Manager first-line queue |
| `PENDING_BOSS` | Manager approved; boss queue |
| `APPROVED_READY` | Boss approved; ready to buy; buyer receipt |
| `RECEIPT_LOGGED` | Receipt stored; variance about to run |
| `VARIANCE_REVIEW` | System variance step |
| `MANUAL_REVIEW` | Over budget; Manager (`MANAGER`) manual close |
| `CLOSED` | Done |

```ts
export type PurchaseRequestStatus =
  | "SUBMITTED"
  | "PENDING_MANAGER"
  | "PENDING_BOSS"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "MANUAL_REVIEW"
  | "CLOSED"

export type QueueName = "manager" | "boss" | "buyer" | "manual"

export interface PurchaseRequest {
  id: string
  title: string
  description: string
  budgetAmount: number
  amount: number | null
  /** ISO 4217. v1 default and only operating currency: `MMK` (Myanmar Kyat). */
  currency: string
  status: PurchaseRequestStatus
  receipts: ReceiptPublic[]
  submitterId: string
  submitterName: string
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

export interface ReceiptPublic {
  id: string
  url: string
  mimeType: string
  downloadName: string
  sortOrder: number
}

/** Receipt log is multipart, not JSON. Do not POST a typed receipt URL. */
export interface LogReceiptFormFields {
  amount: number
  receipt: File[]
}

export interface ManualReviewBody {
  note: string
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
POST /api/v1/auth/login
GET  /api/v1/auth/me
POST /api/v1/users
DELETE /api/v1/users/:id

POST /api/v1/purchase-requests
GET  /api/v1/purchase-requests/:id
GET  /api/v1/purchase-requests/export   CSV; same filters as list; any authenticated
GET  /api/v1/reports                    closed requests; from/to; any authenticated
GET  /api/v1/reports/export             CSV; from/to; any authenticated

GET  /api/v1/queues/manager
GET  /api/v1/queues/boss
GET  /api/v1/queues/buyer
GET  /api/v1/queues/manual

POST /api/v1/purchase-requests/:id/manager-review
POST /api/v1/purchase-requests/:id/boss-review
POST /api/v1/purchase-requests/:id/receipt   multipart: amount + file field receipt 1–5 times
GET  /api/v1/purchase-requests/:id/receipts/:receiptId/file   streams that image (Bearer)
POST /api/v1/purchase-requests/:id/manual-review
```

`POST .../receipt` is **multipart/form-data** (`amount` text field + file field `receipt` 1–5 times). Do not send JSON `{ receiptUrl }`. After success, `receipts[]` holds authenticated GET paths. Never expose `storedName` or the device filename.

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
api.getBlob(`/api/v1/purchase-requests/${id}/receipts/${receiptId}/file`)
api.getBlob("/api/v1/purchase-requests/export")
```

`GET :id` includes `events` (oldest first) for the History timeline. Format every timestamp with `formatYangon` (`Asia/Yangon`, date and time).

List endpoints return `{ items, nextCursor }`. Mutations return `{ purchaseRequest }`. Auth returns `{ user, accessToken }` except `/me` (`{ user }`). Purchase-request lists also include `actionableCount`. Notification lists include `needsActionCount`.

Manual queue `GET /api/v1/queues/manual` is gated to **`MANAGER`** and lists `MANUAL_REVIEW`. Do not add a fifth role. This repo’s SPA uses `/requests` filters, not `/queues/:name` pages.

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

After a review/receipt/manual-close mutation, invalidate `queryKeys.queues.all` and the detail key.
