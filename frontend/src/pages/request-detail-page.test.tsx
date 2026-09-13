import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser, makeRequest, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("RequestDetailPage", () => {
  it("shows Approve and Reject only for the concerned Finance Manager", async () => {
    const item = makeRequest({
      status: "PENDING_MANAGER",
      events: [
        {
          id: "evt-1",
          event: "SUBMIT",
          fromStatus: "SUBMITTED",
          toStatus: "PENDING_MANAGER",
          note: null,
          createdAt: "2026-09-09T09:42:00.000Z",
          actorId: buyerUser.id,
          actorName: buyerUser.name,
          actorRole: "BUYER",
          actorAvatarUrl: null,
        },
        {
          id: "evt-v",
          event: "VARIANCE_OVER",
          fromStatus: "FINANCE_REVIEW",
          toStatus: "MANUAL_REVIEW",
          note: null,
          createdAt: "2026-09-09T09:42:00.000Z",
          actorId: null,
          actorName: "System",
          actorRole: "SYSTEM",
          actorAvatarUrl: null,
        },
      ],
    })

    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith(`/api/v1/purchase-requests/${item.id}`)) {
          return jsonResponse({ purchaseRequest: item })
        }
      },
    })

    expect(await screen.findByRole("button", { name: "Approve" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Reject" })).toBeInTheDocument()
    expect(
      screen.getAllByText("9 Sep 2026, 4:12 PM").length,
    ).toBeGreaterThan(0)
    expect(screen.getByText("Over budget")).toBeInTheDocument()
  })

  it("hides review buttons from a Buyer", async () => {
    const item = makeRequest({ status: "PENDING_MANAGER" })
    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith(`/api/v1/purchase-requests/${item.id}`)) {
          return jsonResponse({ purchaseRequest: item })
        }
      },
    })
    expect(await screen.findByRole("heading", { name: item.title })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Approve" })).not.toBeInTheDocument()
    expect(screen.getByText(/Action buttons appear only/)).toBeInTheDocument()
  })
})
