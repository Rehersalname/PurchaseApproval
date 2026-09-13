import { buyerUser, managerUser } from "@/test/fixtures"
import { requestPath } from "@/test/fetch"
import { renderApp, screen, userEvent } from "@/test/render"

describe("SettingsPage", () => {
  it("shows appearance settings for every signed-in role", async () => {
    await renderApp(null, { route: "/settings", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Settings" })).toBeInTheDocument()
    expect(screen.getAllByRole("button", { name: "Toggle theme" }).length).toBeGreaterThan(0)
    expect(screen.getByRole("button", { name: "Change password" })).toBeInTheDocument()
    expect(screen.getByText("All times are Myanmar time (Asia/Yangon).")).toBeInTheDocument()
    expect(screen.getByText("Currency is Myanmar Kyat (MMK).")).toBeInTheDocument()
    expect(screen.getByText("Language is English.")).toBeInTheDocument()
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

  it("asks before changing the password", async () => {
    const user = userEvent.setup()
    const posts: string[] = []
    await renderApp(null, {
      route: "/settings",
      user: buyerUser,
      fetchHandler: (url, init) => {
        if (
          requestPath(url).endsWith("/api/v1/users/me/password") &&
          init?.method === "POST"
        ) {
          posts.push("password")
        }
      },
    })

    await user.type(screen.getByLabelText("Current password"), "Password123!")
    await user.type(screen.getByLabelText("New password"), "Password456!")
    await user.type(screen.getByLabelText("Confirm new password"), "Password456!")
    await user.click(screen.getByRole("button", { name: "Change password" }))

    expect(
      await screen.findByRole("alertdialog", { name: "Change your password?" }),
    ).toBeInTheDocument()
    expect(posts).toEqual([])
  })
})
