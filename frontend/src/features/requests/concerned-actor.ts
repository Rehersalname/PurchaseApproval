import type { User } from "@/types/api"
import type { PurchaseRequest } from "@/types/api"

export function isConcernedActor(
  request: PurchaseRequest,
  user: User | null | undefined,
): boolean {
  if (!user || user.role === "ADMIN" || !user.isActive) {
    return false
  }

  switch (request.status) {
    case "SUBMITTED":
      return user.role === "OPERATION_MANAGER" && user.id === request.submitterId
    case "PENDING_BOSS":
      return user.role === "BOSS"
    case "PENDING_FINANCE":
      return user.role === "FINANCE_MANAGER"
    case "APPROVED_READY":
      return user.role === "PURCHASING"
    default:
      return false
  }
}

export function countActionable(
  items: PurchaseRequest[],
  user: User | null | undefined,
): number {
  return items.filter((item) => isConcernedActor(item, user)).length
}
