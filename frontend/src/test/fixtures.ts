import type { PurchaseRequest, User } from "@/types/api"

export const operationManagerUser: User = {
  id: "om-1",
  name: "Operations One",
  email: "operations@example.com",
  role: "OPERATION_MANAGER",
  isActive: true,
  avatarUrl: null,
}

export const financeManagerUser: User = {
  id: "fm-1",
  name: "Finance One",
  email: "finance@example.com",
  role: "FINANCE_MANAGER",
  isActive: true,
  avatarUrl: null,
}

export const purchasingUser: User = {
  id: "purch-1",
  name: "Purchasing One",
  email: "purchasing@example.com",
  role: "PURCHASING",
  isActive: true,
  avatarUrl: null,
}

export const bossUser: User = {
  id: "boss-1",
  name: "Boss One",
  email: "boss@example.com",
  role: "BOSS",
  isActive: true,
  avatarUrl: null,
}

export const adminUser: User = {
  id: "admin-1",
  name: "Admin One",
  email: "admin@example.com",
  role: "ADMIN",
  isActive: true,
  avatarUrl: null,
}

export const buyerUser = operationManagerUser
export const managerUser = financeManagerUser

export function makeRequest(
  overrides: Partial<PurchaseRequest> = {},
): PurchaseRequest {
  return {
    id: "req-1",
    requestNumber: "N-260909-0001",
    title: "Office chairs",
    description: "Replacement chairs",
    budgetAmount: 150000,
    amount: null,
    currency: "MMK",
    status: "PENDING_BOSS",
    receipts: [],
    proposalPhotos: [],
    submitterId: operationManagerUser.id,
    submitterName: operationManagerUser.name,
    outletId: "outlet_main",
    outletName: "Main Shop",
    reviewerNote: null,
    createdAt: "2026-09-09T09:42:00.000Z",
    updatedAt: "2026-09-09T09:42:00.000Z",
    closedAt: null,
    events: [],
    ...overrides,
  }
}
