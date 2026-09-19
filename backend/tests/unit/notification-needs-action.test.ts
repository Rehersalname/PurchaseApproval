import { notificationNeedsAction } from "../../src/domain/notification-needs-action"

describe("notificationNeedsAction", () => {
  const operations = { id: "om-1", role: "OPERATION_MANAGER" as const }
  const finance = { id: "fm-1", role: "FINANCE_MANAGER" as const }
  const boss = { id: "boss-1", role: "BOSS" as const }
  const purchasing = { id: "purch-1", role: "PURCHASING" as const }
  const submitted = { status: "SUBMITTED" as const, submitterId: operations.id }
  const pendingBoss = { status: "PENDING_BOSS" as const, submitterId: operations.id }
  const pendingFinance = { status: "PENDING_FINANCE" as const, submitterId: operations.id }
  const ready = { status: "APPROVED_READY" as const, submitterId: operations.id }

  it("keeps resubmit on SUBMITTED for the Operation Manager owner", () => {
    expect(
      notificationNeedsAction({
        type: "RESUBMIT_REQUIRED",
        request: submitted,
        user: operations,
      }),
    ).toBe(true)
    expect(
      notificationNeedsAction({
        type: "RESUBMIT_REQUIRED",
        request: pendingBoss,
        user: operations,
      }),
    ).toBe(false)
  })

  it("keeps Boss review while PENDING_BOSS", () => {
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: pendingBoss,
        user: boss,
      }),
    ).toBe(true)
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: pendingBoss,
        user: finance,
      }),
    ).toBe(false)
  })

  it("keeps Finance review while PENDING_FINANCE", () => {
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: pendingFinance,
        user: finance,
      }),
    ).toBe(true)
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: pendingFinance,
        user: boss,
      }),
    ).toBe(false)
  })

  it("keeps Purchasing action while APPROVED_READY", () => {
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: ready,
        user: purchasing,
      }),
    ).toBe(true)
    expect(
      notificationNeedsAction({
        type: "ACTION_REQUIRED",
        request: ready,
        user: operations,
      }),
    ).toBe(false)
  })
})
