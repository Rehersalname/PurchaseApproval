import { isConcernedActor } from "@/features/requests/concerned-actor"
import { adminUser, buyerUser, makeRequest, managerUser } from "@/test/fixtures"

describe("isConcernedActor", () => {
  it("treats Admin as never concerned", () => {
    expect(isConcernedActor(makeRequest({ status: "PENDING_MANAGER" }), adminUser)).toBe(
      false,
    )
  })

  it("matches the owning Buyer only on Submitted and Ready to buy", () => {
    expect(isConcernedActor(makeRequest({ status: "SUBMITTED" }), buyerUser)).toBe(true)
    expect(isConcernedActor(makeRequest({ status: "APPROVED_READY" }), buyerUser)).toBe(
      true,
    )
    expect(isConcernedActor(makeRequest({ status: "PENDING_MANAGER" }), buyerUser)).toBe(
      false,
    )
  })

  it("matches Finance Manager only on pending manager and manual review", () => {
    expect(isConcernedActor(makeRequest({ status: "PENDING_MANAGER" }), managerUser)).toBe(
      true,
    )
    expect(isConcernedActor(makeRequest({ status: "MANUAL_REVIEW" }), managerUser)).toBe(
      true,
    )
    expect(isConcernedActor(makeRequest({ status: "PENDING_BOSS" }), managerUser)).toBe(
      false,
    )
  })
})
