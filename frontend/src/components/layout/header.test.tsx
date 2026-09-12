import { adminUser, bossUser, buyerUser, managerUser } from "@/test/fixtures"
import { renderApp, screen, userEvent, within } from "@/test/render"

describe("Header", () => {
  it("shows Home, Profile, and Settings links", async () => {
    await renderApp(null, { route: "/" })
    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: "Home" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Profile" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Settings" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Requests" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Reports" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Nara" })).toBeInTheDocument()
  })

  it("shows Login and Register when logged out", async () => {
    await renderApp(null, { route: "/" })
    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: "Login" })).toBeInTheDocument()
    expect(within(header).getByRole("link", { name: "Register" })).toBeInTheDocument()
    expect(within(header).queryByRole("link", { name: buyerUser.name })).not.toBeInTheDocument()
  })

  it("shows Logout for a Buyer and hides Users", async () => {
    await renderApp(null, { route: "/", user: buyerUser })
    const header = screen.getByRole("banner")
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument()
    expect(within(header).getByRole("link", { name: buyerUser.name })).toBeInTheDocument()
    expect(within(header).getByText("BO")).toBeInTheDocument()
  })

  it("hides Users for a Finance Manager", async () => {
    await renderApp(null, { route: "/", user: managerUser })
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument()
  })

  it("shows Users for Boss", async () => {
    await renderApp(null, { route: "/", user: bossUser })
    expect(screen.getByRole("link", { name: "Users" })).toBeInTheDocument()
  })

  it("shows Users for Admin", async () => {
    await renderApp(null, { route: "/", user: adminUser })
    expect(screen.getByRole("link", { name: "Users" })).toBeInTheDocument()
  })

  it("opens the notification menu without crashing", async () => {
    const user = userEvent.setup()
    await renderApp(null, { route: "/", user: buyerUser })
    await user.click(screen.getByRole("button", { name: /notifications/i }))
    expect(screen.queryByText(/unexpected application error/i)).not.toBeInTheDocument()
    expect(await screen.findByText("No notifications.")).toBeInTheDocument()
  })
})
