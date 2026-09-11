import { jsonResponse, requestPath } from "@/test/fetch"
import { renderApp, screen, userEvent, waitFor } from "@/test/render"

describe("RegisterForm", () => {
  it("renders name, email, and password", async () => {
    await renderApp(null, { route: "/register" })
    expect(screen.getByLabelText("Name")).toBeInTheDocument()
    expect(screen.getByLabelText("Email")).toBeInTheDocument()
    expect(screen.getByLabelText("Password")).toBeInTheDocument()
  })

  it("shows a min-length message for a short password", async () => {
    const user = userEvent.setup()
    await renderApp(null, { route: "/register" })
    await user.type(screen.getByLabelText("Name"), "Ada")
    await user.type(screen.getByLabelText("Email"), "ada@example.com")
    await user.type(screen.getByLabelText("Password"), "short")
    await user.click(screen.getByRole("button", { name: "Create account" }))
    expect(
      await screen.findByText("Password must be at least 8 characters"),
    ).toBeInTheDocument()
  })

  it("posts register JSON", async () => {
    const user = userEvent.setup()
    const fetchHandler = vi.fn((url: string, init?: RequestInit) => {
      if (requestPath(url) === "/api/v1/auth/register" && init?.method === "POST") {
        expect(JSON.parse(String(init.body))).toEqual({
          name: "Ada",
          email: "ada@example.com",
          password: "password1",
        })
        return jsonResponse({
          user: {
            id: "buyer-2",
            name: "Ada",
            email: "ada@example.com",
            role: "BUYER",
            isActive: true,
            avatarUrl: null,
          },
          accessToken: "token-2",
        })
      }
    })

    await renderApp(null, { route: "/register", fetchHandler })
    await user.type(screen.getByLabelText("Name"), "Ada")
    await user.type(screen.getByLabelText("Email"), "ada@example.com")
    await user.type(screen.getByLabelText("Password"), "password1")
    await user.click(screen.getByRole("button", { name: "Create account" }))

    await waitFor(() => {
      expect(fetchHandler).toHaveBeenCalled()
    })
  })
})
