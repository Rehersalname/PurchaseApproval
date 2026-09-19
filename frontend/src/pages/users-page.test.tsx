import { adminUser, buyerUser, managerUser } from "@/test/fixtures"
import { jsonResponse, requestPath } from "@/test/fetch"
import { renderApp, screen, userEvent } from "@/test/render"

describe("UsersPage", () => {
  it("shows the users heading for Admin", async () => {
    await renderApp(null, { route: "/users", user: adminUser })
    expect(await screen.findByRole("heading", { name: "Users" })).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Create user" })).toBeInTheDocument()
  })

  it("shows avatar initials next to name and email", async () => {
    await renderApp(null, {
      route: "/users",
      user: adminUser,
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/users")) {
          return jsonResponse({ items: [buyerUser] })
        }
      },
    })
    expect(await screen.findByText(buyerUser.email)).toBeInTheDocument()
    expect(screen.getByText(buyerUser.name)).toBeInTheDocument()
    expect(screen.getByText("OO")).toBeInTheDocument()
  })

  it("redirects a Buyer away from users", async () => {
    await renderApp(null, { route: "/users", user: buyerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("redirects a Manager away from users", async () => {
    await renderApp(null, { route: "/users", user: managerUser })
    expect(await screen.findByRole("heading", { name: "Home" })).toBeInTheDocument()
  })

  it("asks before creating a user", async () => {
    const user = userEvent.setup()
    const posts: string[] = []
    await renderApp(null, {
      route: "/users",
      user: adminUser,
      fetchHandler: (url, init) => {
        if (requestPath(url).endsWith("/api/v1/users") && init?.method === "POST") {
          posts.push("create")
          return jsonResponse({ user: buyerUser }, 201)
        }
      },
    })

    await user.type(screen.getByLabelText("Name"), "New Buyer")
    await user.type(screen.getByLabelText("Email"), "new-buyer@example.com")
    await user.type(screen.getByLabelText("Password"), "Password123!")
    await user.click(screen.getByRole("button", { name: "Create user" }))

    expect(
      await screen.findByRole("alertdialog", { name: "Create this Operation Manager account?" }),
    ).toBeInTheDocument()
    expect(posts).toEqual([])
  })

  it("asks before deleting a user", async () => {
    const user = userEvent.setup()
    const deletes: string[] = []
    await renderApp(null, {
      route: "/users",
      user: adminUser,
      fetchHandler: (url, init) => {
        if (
          requestPath(url).endsWith("/api/v1/users") &&
          (init?.method === "GET" || init?.method === undefined)
        ) {
          return jsonResponse({ items: [adminUser, buyerUser] })
        }
        if (
          requestPath(url).endsWith(`/api/v1/users/${buyerUser.id}`) &&
          init?.method === "DELETE"
        ) {
          deletes.push("delete")
          return new Response(null, { status: 204 })
        }
      },
    })

    expect(await screen.findByText(buyerUser.email)).toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Delete" }))
    expect(
      await screen.findByRole("alertdialog", { name: "Delete this user?" }),
    ).toBeInTheDocument()
    expect(deletes).toEqual([])
  })
})
