import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser } from "@/test/fixtures"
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

  it("shows a snapshot table with title links and step cells", async () => {
    await renderApp(null, {
      route: "/reports",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).includes("/api/v1/reports/export")) {
          return
        }
        if (requestPath(url).includes("/api/v1/reports")) {
          return jsonResponse({
            items: [
              {
                id: "req-1",
                requestNumber: "N-260909-0001",
                title: "Rice Cooker",
                outletName: "Main Shop",
                submitterName: buyerUser.name,
                status: "SUBMITTED",
                displayStatus: "NEEDS_REVISE",
                operationManager: "REVISE",
                boss: "APPROVED",
                finance: "REJECTED",
                purchasing: null,
                budgetAmount: 150000,
                amount: null,
                varianceAmount: null,
                withinBudget: null,
                createdAt: "2026-09-09T09:42:00.000Z",
                closedAt: null,
                currency: "MMK",
              },
            ],
            totals: {
              count: 0,
              totalActual: 0,
              totalBudget: 0,
              overBudgetCount: 0,
              withinBudgetCount: 0,
              ongoingCount: 1,
            },
          })
        }
      },
    })

    expect(await screen.findByRole("link", { name: "Rice Cooker" })).toHaveAttribute(
      "href",
      "/requests/req-1",
    )
    expect(screen.getByText("Main Shop")).toBeInTheDocument()
    expect(screen.getByText("Number")).toBeInTheDocument()
    expect(screen.getByText("N-260909-0001")).toBeInTheDocument()
    expect(screen.getByText("Date")).toBeInTheDocument()
    expect(screen.getByText("9 Sep 2026, 4:12 PM")).toBeInTheDocument()
    expect(screen.getByText("Operation Manager")).toBeInTheDocument()
    expect(screen.getByText("Boss")).toBeInTheDocument()
    expect(screen.getByText("Finance Manager")).toBeInTheDocument()
    expect(screen.getByText("Purchasing")).toBeInTheDocument()
    expect(screen.getByText("Revise")).toBeInTheDocument()
    expect(screen.getByText("Approved")).toBeInTheDocument()
    expect(screen.getByText("Reject")).toBeInTheDocument()
    expect(screen.getByText("—")).toBeInTheDocument()
    expect(screen.getByText("Needs revise")).toBeInTheDocument()
  })
})
