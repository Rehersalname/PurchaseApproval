import { isConcernedActor } from "@/features/requests/concerned-actor"
import {
  adminUser,
  bossUser,
  financeManagerUser,
  makeRequest,
  operationManagerUser,
  purchasingUser,
} from "@/test/fixtures"

describe("isConcernedActor", () => {
  it("treats Admin as never concerned", () => {
    expect(isConcernedActor(makeRequest({ status: "PENDING_BOSS" }), adminUser)).toBe(
      false,
    )
  })

  it("matches the owning Operation Manager only on Submitted", () => {
    expect(
      isConcernedActor(makeRequest({ status: "SUBMITTED" }), operationManagerUser),
    ).toBe(true)
    expect(
      isConcernedActor(makeRequest({ status: "APPROVED_READY" }), operationManagerUser),
    ).toBe(false)
    expect(
      isConcernedActor(makeRequest({ status: "PENDING_BOSS" }), operationManagerUser),
    ).toBe(false)
  })

  it("matches Purchasing on Ready to buy", () => {
    expect(
      isConcernedActor(makeRequest({ status: "APPROVED_READY" }), purchasingUser),
    ).toBe(true)
    expect(
      isConcernedActor(makeRequest({ status: "SUBMITTED" }), purchasingUser),
    ).toBe(false)
  })

  it("matches Finance Manager only on pending finance", () => {
    expect(
      isConcernedActor(makeRequest({ status: "PENDING_FINANCE" }), financeManagerUser),
    ).toBe(true)
    expect(
      isConcernedActor(makeRequest({ status: "PENDING_BOSS" }), financeManagerUser),
    ).toBe(false)
  })

  it("matches Boss only on pending boss", () => {
    expect(isConcernedActor(makeRequest({ status: "PENDING_BOSS" }), bossUser)).toBe(
      true,
    )
    expect(
      isConcernedActor(makeRequest({ status: "PENDING_FINANCE" }), bossUser),
    ).toBe(false)
    expect(
      isConcernedActor(
        makeRequest({
          status: "VARIANCE_REVIEW",
          varianceResult: "OVER_BUDGET",
          bossVarianceAcknowledgedAt: null,
        }),
        bossUser,
      ),
    ).toBe(true)
    expect(
      isConcernedActor(
        makeRequest({
          status: "VARIANCE_REVIEW",
          varianceResult: "OVER_BUDGET",
          bossVarianceAcknowledgedAt: "2026-09-21T10:00:00.000Z",
        }),
        bossUser,
      ),
    ).toBe(false)
  })
})
