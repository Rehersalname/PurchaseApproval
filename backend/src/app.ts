import cors from "cors"
import express from "express"
import helmet from "helmet"
import { env } from "./config/env"
import { prisma } from "./db/prisma"
import { errorHandler } from "./middleware/error-handler"
import { i18nMiddleware } from "./middleware/i18n"
import { notFound } from "./middleware/not-found"
import { v1Router } from "./routes/v1"

export function createApp() {
  const app = express()
  if (env.NODE_ENV === "production") {
    app.set("trust proxy", 1)
  }
  app.use(helmet())
  app.use(cors({ origin: env.CORS_ORIGIN }))
  app.use(i18nMiddleware)
  app.use(express.json())
  app.get("/health", async (_req, res) => {
    try {
      await prisma.$queryRaw`SELECT 1`
      res.status(200).json({ status: "ok" })
    } catch {
      res.status(503).json({ status: "unavailable" })
    }
  })
  app.use("/api/v1", v1Router)
  app.use(notFound)
  app.use(errorHandler)
  return app
}
