import { buyerUser, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("router", () => {
  it("shows the home heading on /", async () => {
    await renderApp(null, { route: "/" })
    expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("redirects unauthenticated settings to login", async () => {
    await renderApp(null, { route: "/settings" })
    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument()
  })

  it("shows settings when authenticated", async () => {
    await renderApp(null, { route: "/settings", user: buyerUser })
    expect(
      await screen.findByRole("heading", { name: "Settings" }),
    ).toBeInTheDocument()
  })

  it("keeps the Buyer-only new request page hidden from a Manager", async () => {
    await renderApp(null, { route: "/requests/new", user: managerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
    expect(
      screen.queryByRole("heading", { name: "New request" }),
    ).not.toBeInTheDocument()
  })
})
