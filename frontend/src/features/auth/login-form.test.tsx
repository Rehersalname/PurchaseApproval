import { jsonResponse, requestPath } from "@/test/fetch"
import { renderApp, screen, userEvent, waitFor } from "@/test/render"

describe("LoginForm", () => {
  it("renders email, password, and submit", async () => {
    await renderApp(null, { route: "/login" })
    expect(screen.getByLabelText("Email")).toBeInTheDocument()
    expect(screen.getByLabelText("Password")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Login" })).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Login" })).toBeInTheDocument()
  })

  it("shows validation messages on empty submit", async () => {
    const user = userEvent.setup()
    await renderApp(null, { route: "/login" })
    await user.click(screen.getByRole("button", { name: "Login" }))
    expect(await screen.findByText("Email is required")).toBeInTheDocument()
    expect(screen.getByText("Password is required")).toBeInTheDocument()
  })

  it("posts login JSON and lands on home", async () => {
    const user = userEvent.setup()
    await renderApp(null, {
      route: "/login",
      fetchHandler: (url, init) => {
        if (requestPath(url) === "/api/v1/auth/login" && init?.method === "POST") {
          expect(JSON.parse(String(init.body))).toEqual({
            email: "buyer@example.com",
            password: "password1",
          })
          return jsonResponse({
            user: {
              id: "buyer-1",
              name: "Buyer One",
              email: "buyer@example.com",
              role: "OPERATION_MANAGER",
              isActive: true,
              avatarUrl: null,
            },
            accessToken: "token-1",
          })
        }
      },
    })

    await user.type(screen.getByLabelText("Email"), "buyer@example.com")
    await user.type(screen.getByLabelText("Password"), "password1")
    await user.click(screen.getByRole("button", { name: "Login" }))

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Home" })).toBeInTheDocument()
    })
  })
})
