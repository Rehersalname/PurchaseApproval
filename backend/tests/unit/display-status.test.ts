import { displayStatus } from "../../src/domain/display-status"

describe("displayStatus", () => {
  it("shows acknowledgment progress for over-budget variance review", () => {
    expect(
      displayStatus({
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
      }),
    ).toBe("VARIANCE_REVIEW")
    expect(
      displayStatus({
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
        bossVarianceAcknowledgedAt: new Date(),
      }),
    ).toBe("BOSS_ACKNOWLEDGED")
    expect(
      displayStatus({
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
        financeVarianceAcknowledgedAt: new Date(),
      }),
    ).toBe("FINANCE_ACKNOWLEDGED")
    expect(
      displayStatus({
        status: "VARIANCE_REVIEW",
        varianceResult: "OVER_BUDGET",
        bossVarianceAcknowledgedAt: new Date(),
        financeVarianceAcknowledgedAt: new Date(),
      }),
    ).toBe("BOSS_AND_FINANCE_ACKNOWLEDGED")
  })

  it("maps SUBMITTED to Draft or Needs revise from events", () => {
    expect(displayStatus({ status: "SUBMITTED" })).toBe("DRAFT")
    expect(displayStatus({ status: "SUBMITTED", events: [] })).toBe("DRAFT")
    expect(
      displayStatus({
        status: "SUBMITTED",
        events: [{ event: "SUBMIT" }, { event: "BOSS_REJECT" }],
      }),
    ).toBe("NEEDS_REVISE")
    expect(
      displayStatus({
        status: "SUBMITTED",
        events: [{ event: "SUBMIT" }, { event: "PURCHASING_REFUSE" }],
      }),
    ).toBe("NEEDS_REVISE")
  })

  it("passes through other statuses", () => {
    expect(displayStatus({ status: "CLOSED", varianceResult: "OVER_BUDGET" })).toBe(
      "CLOSED",
    )
    expect(displayStatus({ status: "PENDING_BOSS" })).toBe("PENDING_BOSS")
  })
})
