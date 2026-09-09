import { buyerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("GuestRoute", () => {
  it("redirects authenticated login visits to home", async () => {
    await renderApp(null, { route: "/login", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })
})
