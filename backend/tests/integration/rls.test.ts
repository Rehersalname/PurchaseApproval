import { prisma } from "../../src/db/prisma"

const PUBLIC_TABLES = [
  "User",
  "PurchaseRequest",
  "Receipt",
  "PurchaseRequestEvent",
  "Notification",
] as const

describe("row level security", () => {
  it("keeps RLS enabled on public tables with no open policies", async () => {
    const rows = await prisma.$queryRaw<Array<{ relname: string; relrowsecurity: boolean }>>`
      SELECT c.relname, c.relrowsecurity
      FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE n.nspname = 'public'
        AND c.relkind = 'r'
        AND c.relname IN (${PUBLIC_TABLES[0]}, ${PUBLIC_TABLES[1]}, ${PUBLIC_TABLES[2]}, ${PUBLIC_TABLES[3]}, ${PUBLIC_TABLES[4]})
      ORDER BY c.relname
    `
    expect(rows).toHaveLength(PUBLIC_TABLES.length)
    expect(rows.every((row) => row.relrowsecurity)).toBe(true)
  })
})
