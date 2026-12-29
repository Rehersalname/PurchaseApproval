import { jsonResponse, requestPath } from "@/test/fetch"
import { purchasingUser, makeRequest } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ReceiptForm", () => {
  it("shows amount and receipt photo fields for Purchasing", async () => {
    const item = makeRequest({
      status: "APPROVED_READY",
    })
    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: purchasingUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith(`/api/v1/purchase-requests/${item.id}`)) {
          return jsonResponse({ purchaseRequest: item })
        }
      },
    })
    expect(await screen.findByLabelText("Actual amount")).toBeInTheDocument()
    expect(screen.getByLabelText("Receipt photos")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Log receipt" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Refuse to buy" })).toBeInTheDocument()
    expect(screen.getByLabelText("Why the budget is not enough")).toBeInTheDocument()
  })
})
