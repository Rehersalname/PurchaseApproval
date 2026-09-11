import type { PurchaseRequest, User } from "@/types/api"

export const buyerUser: User = {
  id: "buyer-1",
  name: "Buyer One",
  email: "buyer@example.com",
  role: "BUYER",
  isActive: true,
  avatarUrl: null,
}

export const managerUser: User = {
  id: "manager-1",
  name: "Manager One",
  email: "manager@example.com",
  role: "MANAGER",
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

export function makeRequest(
  overrides: Partial<PurchaseRequest> = {},
): PurchaseRequest {
  return {
    id: "req-1",
    title: "Office chairs",
    description: "Replacement chairs",
    budgetAmount: 150000,
    amount: null,
    currency: "MMK",
    status: "PENDING_MANAGER",
    receiptUrl: null,
    receiptMimeType: null,
    receiptOriginalName: null,
    submitterId: buyerUser.id,
    submitterName: buyerUser.name,
    reviewerNote: null,
    createdAt: "2026-09-09T09:42:00.000Z",
    updatedAt: "2026-09-09T09:42:00.000Z",
    closedAt: null,
    events: [],
    ...overrides,
  }
}
