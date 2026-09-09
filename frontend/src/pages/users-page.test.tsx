import { adminUser, buyerUser, managerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("UsersPage", () => {
  it("shows the users heading for Admin", async () => {
    await renderApp(null, { route: "/users", user: adminUser })
    expect(await screen.findByRole("heading", { name: "Users" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create user" })).toBeInTheDocument()
  })

  it("redirects a Buyer away from users", async () => {
    await renderApp(null, { route: "/users", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("redirects a Finance Manager away from users", async () => {
    await renderApp(null, { route: "/users", user: managerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })
})
