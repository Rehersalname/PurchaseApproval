import { notificationNeedsAction } from "../../src/domain/notification-needs-action"

describe("notificationNeedsAction", () => {
  const buyer = { id: "buyer-1", role: "BUYER" as const }
  const manager = { id: "manager-1", role: "MANAGER" as const }
  const submitted = { status: "SUBMITTED" as const, submitterId: buyer.id }
  const pendingManager = { status: "PENDING_MANAGER" as const, submitterId: buyer.id }

  it("keeps resubmit on the Buyer while the request is SUBMITTED", () => {
    expect(
      notificationNeedsAction({
        type: "RESUBMIT_REQUIRED",
        request: submitted,
        user: buyer,
      }),
    ).toBe(true)
  })

  it("clears resubmit after the Buyer submits again", () => {
    expect(
      notificationNeedsAction({
        type: "RESUBMIT_REQUIRED",
        request: pendingManager,
        user: buyer,
      }),
    ).toBe(false)
  })

  it("keeps manager review while PENDING_MANAGER", () => {
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: pendingManager,
        user: manager,
      }),
    ).toBe(true)
  })

  it("clears manager review after the request leaves that status", () => {
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: { status: "PENDING_BOSS", submitterId: buyer.id },
        user: manager,
      }),
    ).toBe(false)
  })
})
