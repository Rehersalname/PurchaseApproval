import { clearAccessToken, getAccessToken, setAccessToken } from "@/lib/auth-storage"

describe("auth-storage", () => {
  it("returns a token after setAccessToken", () => {
    setAccessToken("abc")
    expect(getAccessToken()).toBe("abc")
  })

  it("returns null after clearAccessToken", () => {
    setAccessToken("abc")
    clearAccessToken()
    expect(getAccessToken()).toBeNull()
  })

  it("clears when setAccessToken receives null", () => {
    setAccessToken("abc")
    setAccessToken(null)
    expect(getAccessToken()).toBeNull()
  })
})
