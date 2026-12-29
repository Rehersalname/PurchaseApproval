import type { PurchaseRequestStatus } from "./purchase-fsm"

export type SnapshotOm = "DRAFT" | "SUBMITTED" | "REVISE"
export type SnapshotReview = "PENDING" | "APPROVED" | "REJECTED"
export type SnapshotPurchasing = "PENDING" | "LOGGED" | "REFUSED"

export interface ReportSnapshot {
  operationManager: SnapshotOm
  boss: SnapshotReview | null
  finance: SnapshotReview | null
  purchasing: SnapshotPurchasing | null
}

export function reportSnapshot(
  status: PurchaseRequestStatus,
  events: { event: string }[],
): ReportSnapshot {
  const names = events.map((item) => item.event)
  const lastSubmit = names.lastIndexOf("SUBMIT")
  const cycle = lastSubmit >= 0 ? names.slice(lastSubmit) : []
  const inCycle = (event: string) => cycle.includes(event)

  let operationManager: SnapshotOm
  if (lastSubmit < 0) {
    operationManager = "DRAFT"
  } else if (status === "SUBMITTED") {
    operationManager = "REVISE"
  } else {
    operationManager = "SUBMITTED"
  }

  let boss: SnapshotReview | null = null
  if (status === "PENDING_BOSS") {
    boss = "PENDING"
  } else if (inCycle("BOSS_REJECT")) {
    boss = "REJECTED"
  } else if (inCycle("BOSS_APPROVE")) {
    boss = "APPROVED"
  }

  let finance: SnapshotReview | null = null
  if (status === "PENDING_FINANCE") {
    finance = "PENDING"
  } else if (inCycle("FINANCE_REJECT")) {
    finance = "REJECTED"
  } else if (inCycle("FINANCE_APPROVE")) {
    finance = "APPROVED"
  }

  let purchasing: SnapshotPurchasing | null = null
  if (status === "APPROVED_READY") {
    purchasing = "PENDING"
  } else if (inCycle("PURCHASING_REFUSE")) {
    purchasing = "REFUSED"
  } else if (inCycle("LOG_RECEIPT")) {
    purchasing = "LOGGED"
  }

  return { operationManager, boss, finance, purchasing }
}
