import { buyerUser } from "@/test/fixtures"
import { jsonResponse, requestPath } from "@/test/fetch"
import { renderApp, screen } from "@/test/render"

describe("ReportsPage", () => {
  it("shows closed-request reports and export, not cash totals", async () => {
    await renderApp(null, { route: "/reports", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Reports" })).toBeInTheDocument()
    expect(screen.queryByText("Cash")).not.toBeInTheDocument()
    expect(screen.queryByText("Cash equivalents")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument()
    expect(await screen.findByText("Closed purchases")).toBeInTheDocument()
    expect(screen.getByText("Ongoing purchases")).toBeInTheDocument()
    expect(screen.getByText("Over-budget closes")).toBeInTheDocument()
    expect(screen.getByText("Within-budget closes")).toBeInTheDocument()
    expect(screen.queryByText("Actual outflows")).not.toBeInTheDocument()
    expect(screen.queryByText("Budget vs actual")).not.toBeInTheDocument()
  })

  it("links each title to the request and labels variance", async () => {
    await renderApp(null, {
      route: "/reports",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/finance/reports/export")) {
          return
        }
        if (requestPath(url).includes("/api/v1/finance/reports")) {
          return jsonResponse({
            items: [
              {
                id: "req-1",
                title: "Office chairs",
                submitterName: buyerUser.name,
                budgetAmount: 150000,
                amount: 140000,
                varianceAmount: -10000,
                withinBudget: true,
                closedAt: "2026-09-09T09:42:00.000Z",
                currency: "MMK",
              },
              {
                id: "req-2",
                title: "Printer",
                submitterName: buyerUser.name,
                budgetAmount: 100000,
                amount: 120000,
                varianceAmount: 20000,
                withinBudget: false,
                closedAt: "2026-09-09T09:42:00.000Z",
                currency: "MMK",
              },
            ],
            totals: {
              count: 2,
              totalActual: 260000,
              totalBudget: 250000,
              overBudgetCount: 1,
              withinBudgetCount: 1,
              ongoingCount: 0,
            },
          })
        }
      },
    })

    expect(await screen.findByRole("link", { name: "Office chairs" })).toHaveAttribute(
      "href",
      "/requests/req-1",
    )
    expect(screen.getByRole("link", { name: "Printer" })).toHaveAttribute(
      "href",
      "/requests/req-2",
    )
    expect(screen.getByText("Within budget")).toBeInTheDocument()
    expect(screen.getByText("Over budget")).toBeInTheDocument()
  })
})
