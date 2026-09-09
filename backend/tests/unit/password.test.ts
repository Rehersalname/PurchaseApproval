import { hashPassword, verifyPassword } from "../../src/utils/password"

describe("password", () => {
  it("hashes a password differently from plaintext", async () => {
    const hash = await hashPassword("Password123!")
    expect(hash).not.toBe("Password123!")
    expect(hash.startsWith("$2")).toBe(true)
  })

  it("verifies the original password and rejects a wrong one", async () => {
    const hash = await hashPassword("Password123!")
    await expect(verifyPassword("Password123!", hash)).resolves.toBe(true)
    await expect(verifyPassword("wrong-password", hash)).resolves.toBe(false)
  })
})
