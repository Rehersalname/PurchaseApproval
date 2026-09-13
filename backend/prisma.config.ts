import { defineConfig } from "prisma/config"

// Do not import dotenv here. Render's Prisma loader cannot resolve it, and
// hosted env vars are already in process.env. Local generate can use a dummy URL.
const databaseUrl =
  process.env.DIRECT_URL ||
  process.env.DATABASE_URL ||
  "postgresql://127.0.0.1:5432/purchase_approval"

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: { url: databaseUrl },
})
