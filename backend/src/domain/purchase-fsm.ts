export type PurchaseRequestStatus =
  | "SUBMITTED"
  | "PENDING_BOSS"
  | "PENDING_FINANCE"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "CLOSED"
  | "WITHDRAWN"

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
  | "BOSS_VARIANCE_ACK"
  | "FINANCE_VARIANCE_ACK"
  | "VARIANCE_ACK_COMPLETE"
  | "WITHDRAW"

const TRANSITIONS: Record<
  PurchaseRequestStatus,
  Partial<Record<FsmEvent, PurchaseRequestStatus>>
> = {
  SUBMITTED: { SUBMIT: "PENDING_BOSS", WITHDRAW: "WITHDRAWN" },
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
    VARIANCE_OVER: "VARIANCE_REVIEW",
    BOSS_VARIANCE_ACK: "VARIANCE_REVIEW",
    FINANCE_VARIANCE_ACK: "VARIANCE_REVIEW",
    VARIANCE_ACK_COMPLETE: "CLOSED",
  },
  CLOSED: {},
  WITHDRAWN: {},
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
