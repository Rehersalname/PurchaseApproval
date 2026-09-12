import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { Pool } from "pg"
import { env } from "../config/env"

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient
  pool?: Pool
}

function needsSsl(databaseUrl: string): boolean {
  return (
    env.NODE_ENV === "production" ||
    /supabase\.(co|com)/i.test(databaseUrl) ||
    /sslmode=require/i.test(databaseUrl)
  )
}

function createPrisma(): PrismaClient {
  const pool =
    globalForPrisma.pool ??
    new Pool({
      connectionString: env.DATABASE_URL,
      ...(needsSsl(env.DATABASE_URL) ? { ssl: { rejectUnauthorized: true } } : {}),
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
