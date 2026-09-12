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

  it("defaults FILE_STORAGE to local", () => {
    const parsed = parseEnv(valid)
    expect(parsed.FILE_STORAGE).toBe("local")
  })

  it("requires Supabase credentials when FILE_STORAGE is supabase", () => {
    expect(() => parseEnv({ ...valid, FILE_STORAGE: "supabase" })).toThrow(
      /SUPABASE_URL/,
    )
    const parsed = parseEnv({
      ...valid,
      FILE_STORAGE: "supabase",
      SUPABASE_URL: "https://example.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
    })
    expect(parsed.FILE_STORAGE).toBe("supabase")
    expect(parsed.SUPABASE_RECEIPTS_BUCKET).toBe("receipts")
    expect(parsed.SUPABASE_AVATARS_BUCKET).toBe("avatars")
  })

  it("rejects blank Supabase credentials and bucket names", () => {
    expect(() =>
      parseEnv({
        ...valid,
        FILE_STORAGE: "supabase",
        SUPABASE_URL: "   ",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
      }),
    ).toThrow(/SUPABASE_URL/)
    expect(() =>
      parseEnv({
        ...valid,
        FILE_STORAGE: "supabase",
        SUPABASE_URL: "https://example.supabase.co",
        SUPABASE_SERVICE_ROLE_KEY: "service-role-key",
        SUPABASE_RECEIPTS_BUCKET: "   ",
      }),
    ).toThrow(/SUPABASE_RECEIPTS_BUCKET/)
  })

  it("requires DIRECT_URL in production", () => {
    expect(() => parseEnv({ ...valid, NODE_ENV: "production" })).toThrow(
      /DIRECT_URL/,
    )
    const parsed = parseEnv({
      ...valid,
      NODE_ENV: "production",
      DIRECT_URL: "postgresql://app:app@db.example:5432/purchase_approval",
    })
    expect(parsed.DIRECT_URL).toContain("5432")
  })
})
