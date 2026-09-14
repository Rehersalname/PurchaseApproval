import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser, makeRequest } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ReceiptForm", () => {
  it("shows amount and receipt photo fields for the owning Buyer", async () => {
    const item = makeRequest({
      status: "APPROVED_READY",
      submitterId: buyerUser.id,
    })
    await renderApp(null, {
      route: `/requests/${item.id}`,
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith(`/api/v1/purchase-requests/${item.id}`)) {
          return jsonResponse({ purchaseRequest: item })
        }
      },
    })
    expect(await screen.findByLabelText("Actual amount")).toBeInTheDocument()
    expect(screen.getByLabelText("Receipt photos")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Log receipt" })).toBeInTheDocument()
  })
})
