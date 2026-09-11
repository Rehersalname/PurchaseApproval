import { parseEnv } from "../../src/config/env"

const valid = {
  NODE_ENV: "test",
  PORT: "3000",
  DATABASE_URL: "postgresql://app:app@localhost:5434/purchase_approval_test",
  JWT_SECRET: "test-secret-at-least-32-chars-long",
  JWT_EXPIRES_IN: "1h",
  CORS_ORIGIN: "http://localhost:5173",
  UPLOADS_DIR: "uploads/receipts-test",
  AVATARS_DIR: "uploads/avatars-test",
}

describe("parseEnv", () => {
  it("parses a valid fixture", () => {
    const env = parseEnv(valid)
    expect(env.PORT).toBe(3000)
    expect(env.CORS_ORIGIN).toBe("http://localhost:5173")
    expect(env.AVATARS_DIR).toBe("uploads/avatars-test")
  })

  it("defaults AVATARS_DIR to uploads/avatars", () => {
    const env = parseEnv({ ...valid, AVATARS_DIR: undefined })
    expect(env.AVATARS_DIR).toBe("uploads/avatars")
  })

  it("strips a trailing slash from CORS_ORIGIN", () => {
    const env = parseEnv({ ...valid, CORS_ORIGIN: "https://example.com/" })
    expect(env.CORS_ORIGIN).toBe("https://example.com")
  })

  it("throws when JWT_SECRET is missing", () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: undefined })).toThrow(
      /JWT_SECRET/,
    )
  })

  it("throws when JWT_SECRET is shorter than 32 characters", () => {
    expect(() => parseEnv({ ...valid, JWT_SECRET: "too-short" })).toThrow(
      /32/,
    )
  })

  it("throws when DATABASE_URL is not postgres", () => {
    expect(() =>
      parseEnv({ ...valid, DATABASE_URL: "file:./dev.db" }),
    ).toThrow(/postgres/)
  })
})
