import { HttpError } from "../../src/utils/http-error"
import { signAccessToken, verifyAccessToken } from "../../src/utils/jwt"

describe("jwt", () => {
  it("round-trips sub and role", () => {
    const token = signAccessToken({ sub: "user-1", role: "OPERATION_MANAGER" })
    expect(verifyAccessToken(token)).toEqual({ sub: "user-1", role: "OPERATION_MANAGER" })
  })

  it("throws 401 UNAUTHORIZED for garbage tokens", () => {
    try {
      verifyAccessToken("not-a-jwt")
      throw new Error("expected throw")
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError)
      expect((error as HttpError).statusCode).toBe(401)
      expect((error as HttpError).code).toBe("UNAUTHORIZED")
    }
  })

  it("throws 401 UNAUTHORIZED for tampered tokens", () => {
    const token = signAccessToken({ sub: "user-1", role: "OPERATION_MANAGER" })
    try {
      verifyAccessToken(`${token}x`)
      throw new Error("expected throw")
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError)
      expect((error as HttpError).code).toBe("UNAUTHORIZED")
    }
  })

  it("throws 401 UNAUTHORIZED for expired tokens", async () => {
    const token = signAccessToken(
      { sub: "user-1", role: "FINANCE_MANAGER" },
      { expiresIn: "1ms" },
    )
    await new Promise((resolve) => setTimeout(resolve, 20))
    try {
      verifyAccessToken(token)
      throw new Error("expected throw")
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError)
      expect((error as HttpError).code).toBe("UNAUTHORIZED")
    }
  })
})
