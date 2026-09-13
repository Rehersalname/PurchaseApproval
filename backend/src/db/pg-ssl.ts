type PgSsl = { rejectUnauthorized: boolean }

export function pgSslConfig(
  databaseUrl: string,
  nodeEnv: string,
): PgSsl | undefined {
  const isSupabase = /supabase\.(co|com)/i.test(databaseUrl)
  const needsSsl =
    nodeEnv === "production" || isSupabase || /sslmode=require/i.test(databaseUrl)
  if (!needsSsl) {
    return undefined
  }
  // Supabase shared pooler certs encrypt, but Node often rejects the chain
  // when verify-full is on. Prisma migrate still succeeds; `pg` would 500.
  if (isSupabase) {
    return { rejectUnauthorized: false }
  }
  return { rejectUnauthorized: true }
}
