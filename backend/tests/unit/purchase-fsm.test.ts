import { applyTransition, canTransition } from "../../src/domain/purchase-fsm"

describe("purchase FSM", () => {
  it("follows Operation Manager → Boss → Finance → Purchasing", () => {
    expect(applyTransition("SUBMITTED", "SUBMIT")).toBe("PENDING_BOSS")
    expect(applyTransition("PENDING_BOSS", "BOSS_APPROVE")).toBe("PENDING_FINANCE")
    expect(applyTransition("PENDING_FINANCE", "FINANCE_APPROVE")).toBe("APPROVED_READY")
    expect(applyTransition("APPROVED_READY", "LOG_RECEIPT")).toBe("RECEIPT_LOGGED")
    expect(applyTransition("RECEIPT_LOGGED", "RUN_VARIANCE")).toBe("VARIANCE_REVIEW")
    expect(applyTransition("VARIANCE_REVIEW", "VARIANCE_WITHIN")).toBe("CLOSED")
    expect(applyTransition("VARIANCE_REVIEW", "VARIANCE_OVER")).toBe("VARIANCE_REVIEW")
    expect(applyTransition("VARIANCE_REVIEW", "BOSS_VARIANCE_ACK")).toBe("VARIANCE_REVIEW")
    expect(applyTransition("VARIANCE_REVIEW", "FINANCE_VARIANCE_ACK")).toBe(
      "VARIANCE_REVIEW",
    )
    expect(applyTransition("VARIANCE_REVIEW", "VARIANCE_ACK_COMPLETE")).toBe("CLOSED")
  })

  it("returns rejects and purchasing refuse to Operation Manager", () => {
    expect(applyTransition("PENDING_BOSS", "BOSS_REJECT")).toBe("SUBMITTED")
    expect(applyTransition("PENDING_FINANCE", "FINANCE_REJECT")).toBe("SUBMITTED")
    expect(applyTransition("APPROVED_READY", "PURCHASING_REFUSE")).toBe("SUBMITTED")
  })

  it("lets Operation Manager withdraw a needs-revise request", () => {
    expect(applyTransition("SUBMITTED", "WITHDRAW")).toBe("WITHDRAWN")
    expect(canTransition("PENDING_BOSS", "WITHDRAW")).toBe(false)
    expect(canTransition("WITHDRAWN", "SUBMIT")).toBe(false)
  })

  it("blocks skipped reviews", () => {
    expect(canTransition("SUBMITTED", "BOSS_APPROVE")).toBe(false)
    expect(canTransition("PENDING_BOSS", "FINANCE_APPROVE")).toBe(false)
    expect(canTransition("SUBMITTED", "FINANCE_APPROVE")).toBe(false)
    expect(() => applyTransition("PENDING_BOSS", "FINANCE_APPROVE")).toThrow(
      "ILLEGAL_TRANSITION",
    )
  })
})
