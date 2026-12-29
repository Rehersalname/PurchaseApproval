import { reportSnapshot } from "../../src/domain/report-snapshot"

describe("report snapshot", () => {
  it("marks a never-submitted request as draft", () => {
    expect(reportSnapshot("SUBMITTED", [])).toEqual({
      operationManager: "DRAFT",
      boss: null,
      finance: null,
      purchasing: null,
    })
  })

  it("shows Boss pending after submit", () => {
    expect(
      reportSnapshot("PENDING_BOSS", [{ event: "SUBMIT" }]),
    ).toMatchObject({
      operationManager: "SUBMITTED",
      boss: "PENDING",
      finance: null,
      purchasing: null,
    })
  })

  it("matches Finance reject: OM revise, Boss approved, Finance rejected", () => {
    expect(
      reportSnapshot("SUBMITTED", [
        { event: "SUBMIT" },
        { event: "BOSS_APPROVE" },
        { event: "FINANCE_REJECT" },
      ]),
    ).toEqual({
      operationManager: "REVISE",
      boss: "APPROVED",
      finance: "REJECTED",
      purchasing: null,
    })
  })

  it("shows Purchasing logged after a within-budget close", () => {
    expect(
      reportSnapshot("CLOSED", [
        { event: "SUBMIT" },
        { event: "BOSS_APPROVE" },
        { event: "FINANCE_APPROVE" },
        { event: "LOG_RECEIPT" },
        { event: "RUN_VARIANCE" },
        { event: "VARIANCE_WITHIN" },
      ]),
    ).toMatchObject({
      operationManager: "SUBMITTED",
      boss: "APPROVED",
      finance: "APPROVED",
      purchasing: "LOGGED",
    })
  })
})