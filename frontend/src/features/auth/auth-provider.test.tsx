import { useAuth } from "@/features/auth/use-auth"
import { getAccessToken, setAccessToken } from "@/lib/auth-storage"
import { jsonResponse, requestPath } from "@/test/fetch"
import { buyerUser } from "@/test/fixtures"
import { renderApp, screen, waitFor } from "@/test/render"

function Probe() {
  const { isAuthenticated, isReady, user } = useAuth()
  if (!isReady) {
    return <p>Loading…</p>
  }
  return (
    <div>
      <p>{isAuthenticated ? "signed-in" : "signed-out"}</p>
      <p>{user?.email ?? "none"}</p>
    </div>
  )
}

describe("AuthProvider", () => {
  it("is unauthenticated when no token is stored", async () => {
    await renderApp(<Probe />)
    expect(await screen.findByText("signed-out")).toBeInTheDocument()
  })

  it("fetches /me and exposes the user when a token is valid", async () => {
    await renderApp(<Probe />, { user: buyerUser })
    expect(await screen.findByText(buyerUser.email)).toBeInTheDocument()
    expect(screen.getByText("signed-in")).toBeInTheDocument()
  })

  it("clears the token and stays logged out on 401 from /me", async () => {
    setAccessToken("bad-token")
    await renderApp(<Probe />, {
      fetchHandler: (url) => {
        if (requestPath(url).endsWith("/api/v1/auth/me")) {
          return jsonResponse(
            { error: { code: "UNAUTHORIZED", message: "Unauthorized" } },
            401,
          )
        }
      },
    })
    expect(await screen.findByText("signed-out")).toBeInTheDocument()
    expect(getAccessToken()).toBeNull()
    await waitFor(() => {
      expect(screen.queryByText("signed-in")).not.toBeInTheDocument()
    })
  })
})
