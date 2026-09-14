import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { Pool } from "pg"
import { env } from "../config/env"
import { pgSslConfig } from "./pg-ssl"

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient
  pool?: Pool
}

function createPrisma(): PrismaClient {
  const ssl = pgSslConfig(env.DATABASE_URL, env.NODE_ENV)
  const pool =
    globalForPrisma.pool ??
    new Pool({
      connectionString: env.DATABASE_URL,
      connectionTimeoutMillis: 10_000,
      idleTimeoutMillis: 30_000,
      statement_timeout: 20_000,
      query_timeout: 20_000,
      ...(ssl ? { ssl } : {}),
    })
  if (env.NODE_ENV !== "production") {
    globalForPrisma.pool = pool
  }
  const adapter = new PrismaPg(pool)
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma ?? createPrisma()

if (env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma
}

export async function disconnectPrisma(): Promise<void> {
  await prisma.$disconnect()
  if (globalForPrisma.pool) {
    await globalForPrisma.pool.end()
    globalForPrisma.pool = undefined
  }
  globalForPrisma.prisma = undefined
}
