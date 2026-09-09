import type { PurchaseRequestListFilters, QueueName } from "@/types/api"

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
    list: (filters: PurchaseRequestListFilters = {}) =>
      ["purchase-requests", "list", filters] as const,
    detail: (id: string) => ["purchase-requests", "detail", id] as const,
  },
  users: {
    all: ["users"] as const,
  },
  notifications: {
    all: ["notifications"] as const,
  },
  finance: {
    all: ["finance"] as const,
    summary: ["finance", "summary"] as const,
    accounts: ["finance", "accounts"] as const,
    reports: (from: string, to: string) =>
      ["finance", "reports", from, to] as const,
  },
} as const
