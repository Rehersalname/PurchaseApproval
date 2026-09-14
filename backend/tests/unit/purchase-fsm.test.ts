import {
  applyTransition,
  canTransition,
} from "../../src/domain/purchase-fsm"

describe("purchase FSM", () => {
  it("allows the happy-path transitions", () => {
    expect(applyTransition("SUBMITTED", "SUBMIT")).toBe("PENDING_MANAGER")
    expect(applyTransition("PENDING_MANAGER", "MANAGER_APPROVE")).toBe(
      "PENDING_BOSS",
    )
    expect(applyTransition("PENDING_BOSS", "BOSS_APPROVE")).toBe("APPROVED_READY")
    expect(applyTransition("APPROVED_READY", "LOG_RECEIPT")).toBe("RECEIPT_LOGGED")
    expect(applyTransition("RECEIPT_LOGGED", "RUN_VARIANCE")).toBe(
      "VARIANCE_REVIEW",
    )
    expect(applyTransition("VARIANCE_REVIEW", "VARIANCE_WITHIN")).toBe("CLOSED")
    expect(applyTransition("VARIANCE_REVIEW", "VARIANCE_OVER")).toBe(
      "MANUAL_REVIEW",
    )
    expect(applyTransition("MANUAL_REVIEW", "MANUAL_CLOSE")).toBe("CLOSED")
  })

  it("returns reject loops to SUBMITTED", () => {
    expect(applyTransition("PENDING_MANAGER", "MANAGER_REJECT")).toBe("SUBMITTED")
    expect(applyTransition("PENDING_BOSS", "BOSS_REJECT")).toBe("SUBMITTED")
  })

  it("rejects illegal jumps", () => {
    expect(canTransition("PENDING_MANAGER", "BOSS_APPROVE")).toBe(false)
    expect(canTransition("SUBMITTED", "MANAGER_APPROVE")).toBe(false)
    expect(canTransition("APPROVED_READY", "VARIANCE_WITHIN")).toBe(false)
    expect(canTransition("CLOSED", "SUBMIT")).toBe(false)
    expect(() => applyTransition("PENDING_MANAGER", "BOSS_APPROVE")).toThrow(
      "ILLEGAL_TRANSITION",
    )
    expect(() => applyTransition("CLOSED", "MANUAL_CLOSE")).toThrow(
      "ILLEGAL_TRANSITION",
    )
  })
})
