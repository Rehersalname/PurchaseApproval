export type PurchaseRequestStatus =
  | "SUBMITTED"
  | "PENDING_MANAGER"
  | "PENDING_BOSS"
  | "APPROVED_READY"
  | "RECEIPT_LOGGED"
  | "VARIANCE_REVIEW"
  | "MANUAL_REVIEW"
  | "CLOSED"

export type FsmEvent =
  | "SUBMIT"
  | "MANAGER_APPROVE"
  | "MANAGER_REJECT"
  | "BOSS_APPROVE"
  | "BOSS_REJECT"
  | "LOG_RECEIPT"
  | "RUN_VARIANCE"
  | "VARIANCE_WITHIN"
  | "VARIANCE_OVER"
  | "MANUAL_CLOSE"

const TRANSITIONS: Record<
  PurchaseRequestStatus,
  Partial<Record<FsmEvent, PurchaseRequestStatus>>
> = {
  SUBMITTED: { SUBMIT: "PENDING_MANAGER" },
  PENDING_MANAGER: {
    MANAGER_APPROVE: "PENDING_BOSS",
    MANAGER_REJECT: "SUBMITTED",
  },
  PENDING_BOSS: {
    BOSS_APPROVE: "APPROVED_READY",
    BOSS_REJECT: "SUBMITTED",
  },
  APPROVED_READY: { LOG_RECEIPT: "RECEIPT_LOGGED" },
  RECEIPT_LOGGED: { RUN_VARIANCE: "VARIANCE_REVIEW" },
  VARIANCE_REVIEW: {
    VARIANCE_WITHIN: "CLOSED",
    VARIANCE_OVER: "MANUAL_REVIEW",
  },
  MANUAL_REVIEW: { MANUAL_CLOSE: "CLOSED" },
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
