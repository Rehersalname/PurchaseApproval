export type PurchaseRequestStatus =
  | "SUBMITTED"
  | "PENDING_BOSS"
  | "PENDING_FINANCE"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "CLOSED"

export type FsmEvent =
  | "SUBMIT"
  | "BOSS_APPROVE"
  | "BOSS_REJECT"
  | "FINANCE_APPROVE"
  | "FINANCE_REJECT"
  | "LOG_RECEIPT"
  | "PURCHASING_REFUSE"
  | "RUN_VARIANCE"
  | "VARIANCE_WITHIN"
  | "VARIANCE_OVER"

const TRANSITIONS: Record<
  PurchaseRequestStatus,
  Partial<Record<FsmEvent, PurchaseRequestStatus>>
> = {
  SUBMITTED: { SUBMIT: "PENDING_BOSS" },
  PENDING_BOSS: {
    BOSS_APPROVE: "PENDING_FINANCE",
    BOSS_REJECT: "SUBMITTED",
  },
  PENDING_FINANCE: {
    FINANCE_APPROVE: "APPROVED_READY",
    FINANCE_REJECT: "SUBMITTED",
  },
  APPROVED_READY: {
    LOG_RECEIPT: "RECEIPT_LOGGED",
    PURCHASING_REFUSE: "SUBMITTED",
  },
  RECEIPT_LOGGED: { RUN_VARIANCE: "VARIANCE_REVIEW" },
  VARIANCE_REVIEW: {
    VARIANCE_WITHIN: "CLOSED",
    VARIANCE_OVER: "SUBMITTED",
  },
  CLOSED: {},
}

export function canTransition(
  from: PurchaseRequestStatus,
  event: FsmEvent,
): boolean {
  return Boolean(TRANSITIONS[from]?.[event])
}

export function applyTransition(
  from: PurchaseRequestStatus,
  event: FsmEvent,
): PurchaseRequestStatus {
  const to = TRANSITIONS[from]?.[event]
  if (!to) {
    throw new Error("ILLEGAL_TRANSITION")
  }
  return to
}
