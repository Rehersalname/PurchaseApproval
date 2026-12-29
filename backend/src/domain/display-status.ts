export type VarianceResultValue = "WITHIN_BUDGET" | "OVER_BUDGET" | null | undefined

export type DisplayStatusCode =
  | "DRAFT"
  | "NEEDS_REVISE"
  | "SUBMITTED"
  | "PENDING_BOSS"
  | "PENDING_FINANCE"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "BOSS_ACKNOWLEDGED"
  | "FINANCE_ACKNOWLEDGED"
  | "BOSS_AND_FINANCE_ACKNOWLEDGED"
  | "CLOSED"
  | "WITHDRAWN"

export function displayStatus(input: {
  status: string
  varianceResult?: VarianceResultValue
  bossVarianceAcknowledgedAt?: Date | string | null
  financeVarianceAcknowledgedAt?: Date | string | null
  /** Event names in chronological order. Used when status is SUBMITTED. */
  events?: { event: string }[]
}): DisplayStatusCode {
  if (input.status === "SUBMITTED") {
    const names = (input.events ?? []).map((item) => item.event)
    return names.includes("SUBMIT") ? "NEEDS_REVISE" : "DRAFT"
  }
  if (input.status !== "VARIANCE_REVIEW" || input.varianceResult !== "OVER_BUDGET") {
    return input.status as DisplayStatusCode
  }
  const boss = Boolean(input.bossVarianceAcknowledgedAt)
  const finance = Boolean(input.financeVarianceAcknowledgedAt)
  if (boss && finance) {
    return "BOSS_AND_FINANCE_ACKNOWLEDGED"
  }
  if (boss) {
    return "BOSS_ACKNOWLEDGED"
  }
  if (finance) {
    return "FINANCE_ACKNOWLEDGED"
  }
  return "VARIANCE_REVIEW"
}
