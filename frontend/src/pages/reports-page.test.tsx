import { buyerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ReportsPage", () => {
  it("shows closed-request reports and export, not cash totals", async () => {
    await renderApp(null, { route: "/reports", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Reports" })).toBeInTheDocument()
    expect(screen.queryByText("Cash")).not.toBeInTheDocument()
    expect(screen.queryByText("Cash equivalents")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument()
  })
})
