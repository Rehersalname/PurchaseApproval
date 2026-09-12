import { buyerUser, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("SettingsPage", () => {
  it("shows appearance settings for every signed-in role", async () => {
    await renderApp(null, { route: "/settings", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Toggle theme" }).length).toBeGreaterThan(0)
    expect(screen.queryByLabelText("Cash")).not.toBeInTheDocument()
    expect(screen.queryByLabelText("Cash Equivalents")).not.toBeInTheDocument()
  })

  it("does not show opening balances for a Finance Manager", async () => {
    const fetchHandler = vi.fn()
    await renderApp(null, { route: "/settings", user: managerUser, fetchHandler })
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument()
    expect(screen.queryByLabelText("Cash")).not.toBeInTheDocument()
    expect(
      fetchHandler.mock.calls.some(([url]) => String(url).includes("/api/v1/finance/accounts")),
    ).toBe(false)
  })
})
