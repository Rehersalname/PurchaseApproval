import type { PurchaseRequestStatus, Role } from "@prisma/client"

export function notificationNeedsAction(input: {
  type: string
  request: { status: PurchaseRequestStatus; submitterId: string } | null
  user: { id: string; role: Role }
}): boolean {
  const request = input.request
  if (!request) {
    return false
  }

  if (input.type === "RESUBMIT_REQUIRED") {
    return request.status === "SUBMITTED" && request.submitterId === input.user.id
  }

  if (input.type !== "ACTION_REQUIRED") {
    return false
  }

  if (request.status === "PENDING_MANAGER") {
    return input.user.role === "MANAGER"
  }
  if (request.status === "PENDING_BOSS") {
    return input.user.role === "BOSS"
  }
  if (request.status === "APPROVED_READY") {
    return request.submitterId === input.user.id
  }
  if (request.status === "MANUAL_REVIEW") {
    return input.user.role === "MANAGER"
  }

  return false
}
