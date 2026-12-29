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

export type VarianceResult = "WITHIN_BUDGET" | "OVER_BUDGET"

export type QueueName = "boss" | "finance" | "purchasing" | "operations"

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

export interface OutletListResponse {
  items: Outlet[]
}

export interface PurchaseRequest {
  id: string
  requestNumber: string
  title: string
  description: string | null
  budgetAmount: number
  amount: number | null
  currency: string
  status: PurchaseRequestStatus
  displayStatus?: DisplayStatusCode
  varianceResult?: VarianceResult | null
  bossVarianceAcknowledgedAt?: string | null
  bossVarianceNote?: string | null
  financeVarianceAcknowledgedAt?: string | null
  financeVarianceNote?: string | null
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
  outletId: string
}

export interface PatchPurchaseRequestBody {
  title?: string
  description?: string
  budgetAmount?: number
  currency?: string
  outletId?: string
}

export interface ReviewDecisionBody {
  decision: "APPROVE" | "REJECT"
  note?: string
}

export interface RefusePurchaseBody {
  note: string
}

export interface LogReceiptFormFields {
  amount: number
  receipt: File[]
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

export type ReportSnapshotOm = "DRAFT" | "SUBMITTED" | "REVISE"
export type ReportSnapshotReview = "PENDING" | "APPROVED" | "REJECTED"
export type ReportSnapshotPurchasing = "PENDING" | "LOGGED" | "REFUSED"

export interface ReportItem {
  id: string
  requestNumber: string
  title: string
  outletName: string
  submitterName: string
  status: PurchaseRequestStatus
  displayStatus?: DisplayStatusCode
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

export interface ReportsResponse {
  items: ReportItem[]
  totals: {
    count: number
    totalActual: number
    totalBudget: number
    overBudgetCount: number
    withinBudgetCount: number
    ongoingCount: number
  }
}
