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

export type Role = "BUYER" | "MANAGER" | "BOSS" | "ADMIN"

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
  actorAvatarUrl: string | null
}

export interface ReceiptPublic {
  id: string
  url: string
  mimeType: string
  downloadName: string
  sortOrder: number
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
  submitterId: string
  submitterName: string
  reviewerNote: string | null
  createdAt: string
  updatedAt: string
  closedAt: string | null
  events?: PurchaseRequestEvent[]
}

export interface PurchaseRequestListFilters {
  status?: PurchaseRequestStatus | ""
  submitterId?: string
  createdFrom?: string
  createdTo?: string
  updatedFrom?: string
  updatedTo?: string
  closedFrom?: string
  closedTo?: string
}

export interface PurchaseRequestListResponse {
  items: PurchaseRequest[]
  nextCursor: string | null
  actionableCount: number
}

export interface PurchaseRequestResponse {
  purchaseRequest: PurchaseRequest
}

export interface CreatePurchaseRequestBody {
  title: string
  description?: string
  budgetAmount: number
  currency?: string
}

export interface PatchPurchaseRequestBody {
  title?: string
  description?: string
  budgetAmount?: number
  currency?: string
}

export interface ReviewDecisionBody {
  decision: "APPROVE" | "REJECT"
  note?: string
}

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

export interface ChangePasswordBody {
  currentPassword: string
  newPassword: string
}

export interface ResetPasswordBody {
  password: string
}

export interface UserListResponse {
  items: User[]
  nextCursor: string | null
}

export interface UserResponse {
  user: User
}

export interface AppNotification {
  id: string
  type: string
  purchaseRequestId: string | null
  title: string
  body: string
  readAt: string | null
  createdAt: string
  needsAction: boolean
}

export interface NotificationListResponse {
  items: AppNotification[]
  nextCursor: string | null
  needsActionCount: number
}

export interface ClosedPurchase {
  id: string
  title: string
  submitterName: string
  budgetAmount: number
  amount: number
  varianceAmount: number
  withinBudget: boolean
  closedAt: string | null
  currency: string
}

export interface ReportsResponse {
  items: ClosedPurchase[]
  totals: {
    count: number
    totalActual: number
    totalBudget: number
    overBudgetCount: number
    withinBudgetCount: number
    ongoingCount: number
  }
}
