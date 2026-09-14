import { jsonResponse, requestPath, requestUrl } from "@/test/fetch"
import { buyerUser, makeRequest, managerUser } from "@/test/fixtures"
import { renderApp, screen, userEvent } from "@/test/render"

describe("RequestsPage", () => {
  it("shows the heading and items for an authenticated manager", async () => {
    await renderApp(null, {
      route: "/requests",
      user: managerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/purchase-requests")) {
          return jsonResponse({
            items: [makeRequest({ title: "Office chairs" })],
          })
        }
      },
    })
    expect(await screen.findByRole("heading", { name: "Requests" })).toBeInTheDocument()
    expect(await screen.findAllByText("Office chairs")).not.toHaveLength(0)
    expect(screen.getAllByRole("link", { name: "Take action" }).length).toBeGreaterThan(0)
    const from = screen.getByLabelText("From")
    const to = screen.getByLabelText("To")
    const status = screen.getByLabelText("Status")
    expect(from.compareDocumentPosition(to) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(to.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(screen.queryByLabelText("Created from")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Updated from")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Closed from")).not.toBeInTheDocument()
  })

  it("does not show manager actions to a Buyer", async () => {
    await renderApp(null, {
      route: "/requests",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/purchase-requests")) {
          return jsonResponse({
            items: [makeRequest({ title: "Office chairs" })],
          })
        }
      },
    })
    expect(await screen.findAllByText("Office chairs")).not.toHaveLength(0)
    expect(screen.queryByRole("link", { name: "Take action" })).not.toBeInTheDocument()
    expect(screen.queryAllByRole("button", { name: "Approve" })).toHaveLength(0)
  })

  it("loads the next page of requests", async () => {
    const user = userEvent.setup()
    await renderApp(null, {
      route: "/requests",
      user: managerUser,
      fetchHandler: (url) => {
        if (!requestPath(url).endsWith("/api/v1/purchase-requests")) {
          return
        }
        if (requestUrl(url).includes("cursor=")) {
          return jsonResponse({
            items: [makeRequest({ id: "r2", title: "Second page" })],
            nextCursor: null,
            actionableCount: 2,
          })
        }
        return jsonResponse({
          items: [makeRequest({ id: "r1", title: "First page" })],
          nextCursor: "page-2",
          actionableCount: 2,
        })
      },
    })
    expect(await screen.findAllByText("First page")).not.toHaveLength(0)
    expect(screen.queryByText("Second page")).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Load more" }))
    expect(await screen.findAllByText("Second page")).not.toHaveLength(0)
  })
})
