import { loginSchema, registerSchema } from "@/features/auth/schemas"

describe("auth schemas", () => {
  it("rejects empty and invalid login emails", () => {
    expect(loginSchema.safeParse({ email: "", password: "secret" }).success).toBe(
      false,
    )
    expect(
      loginSchema.safeParse({ email: "not-an-email", password: "secret" }).success,
    ).toBe(false)
  })

  it("rejects a register password shorter than 8 characters", () => {
    const result = registerSchema.safeParse({
      name: "Ada",
      email: "ada@example.com",
      password: "short",
    })
    expect(result.success).toBe(false)
  })

  it("parses valid payloads", () => {
    expect(
      loginSchema.safeParse({ email: "ada@example.com", password: "secret" }).success,
    ).toBe(true)
    expect(
      registerSchema.safeParse({
        name: "Ada",
        email: "ada@example.com",
        password: "password1",
      }).success,
    ).toBe(true)
  })
})
