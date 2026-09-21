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

  it("passes through other statuses", () => {
    expect(displayStatus({ status: "CLOSED", varianceResult: "OVER_BUDGET" })).toBe(
      "CLOSED",
    )
    expect(displayStatus({ status: "PENDING_BOSS" })).toBe("PENDING_BOSS")
  })
})
