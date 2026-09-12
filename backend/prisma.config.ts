import "dotenv/config"
import { defineConfig } from "prisma/config"

const isProduction = process.env.NODE_ENV === "production"
const databaseUrl = isProduction
  ? process.env.DIRECT_URL
  : process.env.DIRECT_URL || process.env.DATABASE_URL
if (!databaseUrl) {
  throw new Error(
    isProduction
      ? "DIRECT_URL is required in production"
      : "DIRECT_URL or DATABASE_URL is required",
  )
}

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: databaseUrl },
})
