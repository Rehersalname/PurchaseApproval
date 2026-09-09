import { buyerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ProtectedRoute", () => {
  it("redirects unauthenticated profile visits to login", async () => {
    await renderApp(null, { route: "/profile" })
    expect(
      await screen.findByRole("heading", { name: "Login" }),
    ).toBeInTheDocument()
  })

  it("shows the profile heading when authenticated", async () => {
    await renderApp(null, { route: "/profile", user: buyerUser })
    expect(
      await screen.findByRole("heading", { name: "Profile" }),
    ).toBeInTheDocument()
  })
})
