import { pgSslConfig } from "../../src/db/pg-ssl"

describe("pgSslConfig", () => {
  it("skips TLS for local Docker URLs", () => {
    expect(
      pgSslConfig("postgresql://app:app@localhost:5434/purchase_approval", "test"),
    ).toBeUndefined()
  })

  it("encrypts without verify-full on Supabase hosts", () => {
    expect(
      pgSslConfig(
        "postgresql://postgres.ref:pw@aws-0-ap-southeast-1.pooler.supabase.com:6543/postgres",
        "production",
      ),
    ).toEqual({ rejectUnauthorized: false })
  })

  it("keeps verify-full for other production hosts", () => {
    expect(
      pgSslConfig("postgresql://app:app@db.example:5432/purchase_approval", "production"),
    ).toEqual({ rejectUnauthorized: true })
  })
})
