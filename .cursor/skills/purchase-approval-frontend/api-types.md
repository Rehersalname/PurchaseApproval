# Strict TypeScript interfaces for all API payloads

Single module: `src/types/api.ts`. Export interfaces (and string-literal unions). Do not duplicate shapes inline in hooks or components. Do not use `any`, `Record<string, any>`, or untyped `json()`.

The **shipped** file in this repo is the source of truth. Align this skill with `PROJECT_SPEC.md` roles and statuses — not the old BUYER/MANAGER scaffold.

Error envelope (all failures), matching the backend:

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
export type Role =
  | "OPERATION_MANAGER"
  | "BOSS"
  | "FINANCE_MANAGER"
  | "PURCHASING"
  | "ADMIN"

export interface User {
  id: string
  name: string
  email: string
  role: Role
  isActive: boolean
  createdAt?: string
  avatarUrl: string | null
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

| Status | Meaning |
| --- | --- |
| `SUBMITTED` | After reject/refuse → Display **Needs revise** (OM Save / Submit / Withdraw). Rare never-submitted → **Draft** |
| `PENDING_BOSS` | Waiting on Boss |
| `PENDING_FINANCE` | Waiting on Finance Manager |
| `APPROVED_READY` | Waiting on Purchasing (receipt or refuse) |
| `RECEIPT_LOGGED` | Brief system state during variance |
| `VARIANCE_REVIEW` | Over-budget waiting on Boss and/or Finance Acknowledge (within closes immediately) |
| `CLOSED` | Done (within budget, or over budget after dual Acknowledge) |
| `WITHDRAWN` | OM withdrew after Needs revise (terminal; history kept) |

```ts
export type PurchaseRequestStatus =
  | "SUBMITTED"
  | "PENDING_BOSS"
  | "PENDING_FINANCE"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "CLOSED"
  | "WITHDRAWN"

export type DisplayStatusCode =
  | PurchaseRequestStatus
  | "DRAFT"
  | "NEEDS_REVISE"
  | "BOSS_ACKNOWLEDGED"
  | "FINANCE_ACKNOWLEDGED"
  | "BOSS_AND_FINANCE_ACKNOWLEDGED"

export type QueueName = "boss" | "finance" | "purchasing" | "operations"

export interface RequestPhoto {
  id: string
  url: string
  mimeType: string
  downloadName: string
  sortOrder: number
}

export type ReceiptPublic = RequestPhoto

export interface Outlet {
  id: string
  name: string
  isActive: boolean
}

export interface PurchaseRequest {
  id: string
  title: string
  description: string | null
  budgetAmount: number
  amount: number | null
  currency: string
  status: PurchaseRequestStatus
  receipts: ReceiptPublic[]
  proposalPhotos: RequestPhoto[]
  submitterId: string
  submitterName: string
  outletId: string
  outletName: string
  reviewerNote: string | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
  events?: PurchaseRequestEvent[]
}

export interface CreatePurchaseRequestBody {
  title: string
  description?: string
  budgetAmount: number
  currency?: string
  outletId: string
  submit?: boolean
}

export interface ReviewDecisionBody {
  decision: "APPROVE" | "REJECT"
  note?: string
}

export interface RefuseBody {
  note: string
}

/** Receipt log is multipart, not JSON. Do not POST a typed receipt URL. */
export interface LogReceiptFormFields {
  amount: number
  receipt: File[]
}

export type ReportSnapshotOm = "DRAFT" | "SUBMITTED" | "REVISE"
export type ReportSnapshotReview = "PENDING" | "APPROVED" | "REJECTED"
export type ReportSnapshotPurchasing = "PENDING" | "LOGGED" | "REFUSED"

export interface ReportItem {
  id: string
  title: string
  outletName: string
  submitterName: string
  status: PurchaseRequestStatus
  operationManager: ReportSnapshotOm
  boss: ReportSnapshotReview | null
  finance: ReportSnapshotReview | null
  purchasing: ReportSnapshotPurchasing | null
  budgetAmount: number
  amount: number | null
  varianceAmount: number | null
  withinBudget: boolean | null
  createdAt: string
  closedAt: string | null
  currency: string
}
```

There is **no** `PENDING_MANAGER`, `MANUAL_REVIEW`, `estimatedBudget`, `manager-review`, or `manual-review`.

Do not invent extra payload fields. If the backend adds one, update `src/types/api.ts` first.

## HTTP contract

Prefix: **`/api/v1`**.

```
POST /api/v1/auth/login
GET  /api/v1/auth/me
POST /api/v1/users
DELETE /api/v1/users/:id

POST /api/v1/purchase-requests
GET  /api/v1/purchase-requests
GET  /api/v1/purchase-requests/:id
PATCH /api/v1/purchase-requests/:id
POST /api/v1/purchase-requests/:id/submit
GET  /api/v1/purchase-requests/export
GET  /api/v1/outlets
GET  /api/v1/reports
GET  /api/v1/reports/export

GET  /api/v1/queues/boss
GET  /api/v1/queues/finance
GET  /api/v1/queues/purchasing
GET  /api/v1/queues/operations

POST /api/v1/purchase-requests/:id/boss-review
POST /api/v1/purchase-requests/:id/finance-review
POST /api/v1/purchase-requests/:id/refuse
POST /api/v1/purchase-requests/:id/receipt          multipart: amount + receipt 1–5
GET  /api/v1/purchase-requests/:id/receipts/:receiptId/file
POST /api/v1/purchase-requests/:id/proposal-photos  multipart: photo 1–5
GET  /api/v1/purchase-requests/:id/proposal-photos/:photoId/file
```

`POST .../receipt` and `POST .../proposal-photos` are **multipart/form-data**. Do not send JSON `{ receiptUrl }`. After success, arrays hold authenticated GET paths. Never expose `storedName` or the device filename.
