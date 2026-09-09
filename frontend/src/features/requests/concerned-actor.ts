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
      return user.role === "BUYER" && user.id === request.submitterId
    case "PENDING_MANAGER":
      return user.role === "MANAGER"
    case "PENDING_BOSS":
      return user.role === "BOSS"
    case "APPROVED_READY":
      return user.role === "BUYER" && user.id === request.submitterId
    case "MANUAL_REVIEW":
      return user.role === "MANAGER"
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
