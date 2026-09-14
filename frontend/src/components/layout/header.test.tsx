import { adminUser, bossUser, buyerUser, managerUser } from "@/test/fixtures"
import { jsonResponse, requestPath } from "@/test/fetch"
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

  it("shows Login and not Register when logged out", async () => {
    await renderApp(null, { route: "/" })
    const header = screen.getByRole("banner")
    expect(within(header).getByRole("link", { name: "Login" })).toBeInTheDocument()
    expect(within(header).queryByRole("link", { name: "Register" })).not.toBeInTheDocument()
    expect(within(header).queryByRole("link", { name: buyerUser.name })).not.toBeInTheDocument()
  })

  it("asks before logging out", async () => {
    const user = userEvent.setup()
    await renderApp(null, { route: "/", user: buyerUser })
    await user.click(screen.getByRole("button", { name: "Logout" }))
    expect(screen.getByRole("alertdialog", { name: "Log out?" })).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "No" }))
    expect(screen.queryByRole("alertdialog", { name: "Log out?" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument()
  })

  it("shows Logout for a Buyer and hides Users", async () => {
    await renderApp(null, { route: "/", user: buyerUser })
    const header = screen.getByRole("banner")
    expect(screen.getByRole("button", { name: "Logout" })).toBeInTheDocument()
    expect(screen.queryByRole("link", { name: "Users" })).not.toBeInTheDocument()
    expect(within(header).getByLabelText(buyerUser.name)).toBeInTheDocument()
    expect(within(header).getByText("BO")).toBeInTheDocument()
  })

  it("hides Users for a Manager", async () => {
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

  it("shows a red badge only for notifications that still need action", async () => {
    await renderApp(null, {
      route: "/",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/notifications")) {
          return jsonResponse({
            items: [
              {
                id: "need",
                type: "ACTION_REQUIRED",
                purchaseRequestId: "r1",
                title: "Ready to buy",
                body: "Log the receipt",
                readAt: null,
                createdAt: "2026-09-09T09:42:00.000Z",
                needsAction: true,
              },
              {
                id: "done",
                type: "RESUBMIT_REQUIRED",
                purchaseRequestId: "r2",
                title: "Old reject",
                body: "Already resubmitted",
                readAt: null,
                createdAt: "2026-09-09T09:42:00.000Z",
                needsAction: false,
              },
            ],
            nextCursor: null,
            needsActionCount: 1,
          })
        }
      },
    })
    const bell = await screen.findByRole("button", { name: /notifications/i })
    expect(await within(bell).findByText("1")).toBeInTheDocument()

    const user = userEvent.setup()
    await user.click(bell)
    expect(await screen.findByText("Ready to buy")).toBeInTheDocument()
    expect(screen.getByText("Old reject")).toBeInTheDocument()
    expect(screen.getAllByText("Open request")).toHaveLength(2)
    expect(screen.getByRole("button", { name: "Mark as read" })).toBeInTheDocument()
  })

  it("uses needsActionCount for the badge when the page is truncated", async () => {
    await renderApp(null, {
      route: "/",
      user: buyerUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/notifications")) {
          return jsonResponse({
            items: [
              {
                id: "done",
                type: "RESUBMIT_REQUIRED",
                purchaseRequestId: "r2",
                title: "Old reject",
                body: "Already resubmitted",
                readAt: null,
                createdAt: "2026-09-09T09:42:00.000Z",
                needsAction: false,
              },
            ],
            nextCursor: "more",
            needsActionCount: 3,
          })
        }
      },
    })
    const bell = await screen.findByRole("button", { name: /notifications/i })
    expect(await within(bell).findByText("3")).toBeInTheDocument()
  })

  it("opens the notification menu without crashing", async () => {
    const user = userEvent.setup()
    await renderApp(null, { route: "/", user: buyerUser })
    await user.click(screen.getByRole("button", { name: /notifications/i }))
    expect(screen.queryByText(/unexpected application error/i)).not.toBeInTheDocument()
    expect(await screen.findByText("No notifications.")).toBeInTheDocument()
  })
})
