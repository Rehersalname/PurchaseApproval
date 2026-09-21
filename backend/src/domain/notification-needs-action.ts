import type { PurchaseRequestStatus, Role } from "@prisma/client"

export function notificationKey(type: string, purchaseRequestId: string | null): string {
  return `${type}:${purchaseRequestId ?? ""}`
}

export function latestNotificationIds(
  rows: {
    id: string
    type: string
    purchaseRequestId: string | null
    createdAt: Date | string
  }[],
): Map<string, string> {
  const latest = new Map<string, { id: string; createdAt: number }>()
  for (const row of rows) {
    const key = notificationKey(row.type, row.purchaseRequestId)
    const createdAt = new Date(row.createdAt).getTime()
    const current = latest.get(key)
    if (
      !current ||
      createdAt > current.createdAt ||
      (createdAt === current.createdAt && row.id > current.id)
    ) {
      latest.set(key, { id: row.id, createdAt })
    }
  }
  return new Map([...latest].map(([key, value]) => [key, value.id]))
}

export function notificationNeedsAction(input: {
  type: string
  request: {
    status: PurchaseRequestStatus
    submitterId: string
    varianceResult?: string | null
    bossVarianceAcknowledgedAt?: Date | string | null
    financeVarianceAcknowledgedAt?: Date | string | null
  } | null
  user: { id: string; role: Role }
  id?: string
  latestId?: string
}): boolean {
  const request = input.request
  if (!request) {
    return false
  }

  let matches = false
  if (input.type === "RESUBMIT_REQUIRED") {
    matches = request.status === "SUBMITTED" && request.submitterId === input.user.id
  } else if (input.type === "ACTION_REQUIRED") {
    if (request.status === "PENDING_BOSS") {
      matches = input.user.role === "BOSS"
    } else if (request.status === "PENDING_FINANCE") {
      matches = input.user.role === "FINANCE_MANAGER"
    } else if (request.status === "APPROVED_READY") {
      matches = input.user.role === "PURCHASING"
    } else if (
      request.status === "VARIANCE_REVIEW" &&
      request.varianceResult === "OVER_BUDGET"
    ) {
      if (input.user.role === "BOSS") {
        matches = !request.bossVarianceAcknowledgedAt
      } else if (input.user.role === "FINANCE_MANAGER") {
        matches = !request.financeVarianceAcknowledgedAt
      }
    }
  }

  if (!matches) {
    return false
  }
  if (input.id && input.latestId) {
    return input.id === input.latestId
  }
  return true
}
