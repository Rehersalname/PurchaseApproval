import { jsonResponse, requestPath } from "@/test/fetch"
import { bossUser, makeRequest, operationManagerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("RequestDetailPage", () => {
  it("shows Approve and Reject only for the concerned Boss", async () => {
    const item = makeRequest({
      status: "PENDING_BOSS",
      events: [
        {
          id: "evt-1",
          event: "SUBMIT",
          fromStatus: "SUBMITTED",
          toStatus: "PENDING_BOSS",
          note: null,
          createdAt: "2026-09-09T09:42:00.000Z",
          actorId: operationManagerUser.id,
          actorName: operationManagerUser.name,
          actorRole: "OPERATION_MANAGER",
          actorAvatarUrl: null,
        },
        {
          id: "evt-v",
          event: "VARIANCE_OVER",
          fromStatus: "VARIANCE_REVIEW",
          toStatus: "SUBMITTED",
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
      user: bossUser,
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

  it("hides review buttons from an Operation Manager", async () => {
    const item = makeRequest({ status: "PENDING_BOSS" })
    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: operationManagerUser,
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

  it("lets the Operation Manager attach proposal photos while Submitted", async () => {
    const item = makeRequest({ status: "SUBMITTED" })
    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: operationManagerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith(`/api/v1/purchase-requests/${item.id}`)) {
          return jsonResponse({ purchaseRequest: item })
        }
      },
    })
    expect(await screen.findByLabelText("Proposal photos")).toBeInTheDocument()
    expect(screen.getByText(/Upload 1–5 photos of the item or quote/)).toBeInTheDocument()
    expect(await screen.findByRole("option", { name: "Main Shop" })).toBeInTheDocument()
    expect(screen.getByLabelText("Outlet")).toHaveValue(item.outletId)
  })
})
