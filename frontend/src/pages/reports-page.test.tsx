import { buyerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ReportsPage", () => {
  it("shows liquidity headings and export", async () => {
    await renderApp(null, { route: "/reports", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Reports" })).toBeInTheDocument()
    expect(screen.getByText("Cash")).toBeInTheDocument()
    expect(screen.getByText("Cash equivalents")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument()
  })
})
