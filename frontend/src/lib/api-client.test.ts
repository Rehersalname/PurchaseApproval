import { api, ApiError } from "@/lib/api-client"
import { setAccessToken } from "@/lib/auth-storage"
import { jsonResponse, requestPath } from "@/test/fetch"

describe("api-client", () => {
  it("sends Authorization when a token is stored", async () => {
    setAccessToken("test-token")
    const fetchMock = vi.fn(async () => jsonResponse({ user: { id: "1" } }))
    vi.stubGlobal("fetch", fetchMock)

    await api.get("/api/v1/auth/me")

    expect(fetchMock).toHaveBeenCalled()
    const init = (fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1]
    const headers = new Headers(init.headers)
    expect(headers.get("Authorization")).toBe("Bearer test-token")
  })

  it("omits Authorization when no token is stored", async () => {
    const fetchMock = vi.fn(async () => jsonResponse({ user: { id: "1" } }))
    vi.stubGlobal("fetch", fetchMock)

    await api.get("/api/v1/auth/me")

    expect(fetchMock).toHaveBeenCalled()
    const init = (fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1]
    const headers = new Headers(init.headers)
    expect(headers.get("Authorization")).toBeNull()
  })

  it("throws ApiError with status on non-OK", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ error: { code: "UNAUTHORIZED", message: "No" } }, 401),
      ),
    )

    await expect(api.get("/api/v1/auth/me")).rejects.toMatchObject({
      status: 401,
      code: "UNAUTHORIZED",
    } satisfies Partial<ApiError>)
  })

  it("postForm sends FormData without JSON content type", async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      expect(requestPath(input)).toBe("/api/v1/purchase-requests/req-1/receipt")
      return jsonResponse({ purchaseRequest: { id: "req-1" } })
    })
    vi.stubGlobal("fetch", fetchMock)

    const formData = new FormData()
    formData.set("amount", "10")
    await api.postForm("/api/v1/purchase-requests/req-1/receipt", formData)

    expect(fetchMock).toHaveBeenCalled()
    const init = (fetchMock.mock.calls[0] as unknown as [unknown, RequestInit])[1]
    const headers = new Headers(init.headers)
    expect(headers.get("Content-Type")).not.toBe("application/json")
    expect(init.body).toBeInstanceOf(FormData)
  })

  it("getBlob returns a Blob on 200", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async () =>
          new Response("hello", {
            status: 200,
            headers: { "Content-Type": "text/plain" },
          }),
      ),
    )

    const blob = await api.getBlob("/api/v1/purchase-requests/export")
    expect(blob).toBeInstanceOf(Blob)
    expect(await blob.text()).toBe("hello")
  })

  it("delete returns undefined on 204", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 204 })),
    )

    await expect(api.delete("/api/v1/users/me/avatar")).resolves.toBeUndefined()
  })
})
