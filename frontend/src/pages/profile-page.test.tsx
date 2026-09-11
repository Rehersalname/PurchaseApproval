import { adminUser, buyerUser } from "@/test/fixtures"
import { renderApp, screen } from "@/test/render"

describe("ProfilePage", () => {
  it("shows a labeled profile picture upload for a logged-in Buyer", async () => {
    await renderApp(null, { route: "/profile", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Profile" })).toBeInTheDocument()
    expect(screen.getByLabelText("Profile picture")).toBeInTheDocument()
    expect(screen.getByText(buyerUser.name)).toBeInTheDocument()
    expect(screen.getByText(buyerUser.email)).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Remove profile picture" })).not.toBeInTheDocument()
  })

  it("shows the upload control for Admin", async () => {
    await renderApp(null, { route: "/profile", user: adminUser })
    expect(await screen.findByLabelText("Profile picture")).toBeInTheDocument()
    expect(screen.getByLabelText("Profile picture")).toHaveAttribute("accept", "image/*")
  })
})
