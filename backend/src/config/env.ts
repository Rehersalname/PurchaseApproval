import dotenv from "dotenv"
import path from "path"

if (process.env.NODE_ENV !== "test") {
  dotenv.config({ path: path.resolve(process.cwd(), ".env") })
}

const NODE_ENVS = ["development", "test", "production"] as const

export type NodeEnv = (typeof NODE_ENVS)[number]

export type Env = {
  NODE_ENV: NodeEnv
  PORT: number
  DATABASE_URL: string
  JWT_SECRET: string
  JWT_EXPIRES_IN: string
  CORS_ORIGIN: string
  UPLOADS_DIR: string
  AVATARS_DIR: string
}

function isNodeEnv(value: string): value is NodeEnv {
  return (NODE_ENVS as readonly string[]).includes(value)
}

export function parseEnv(source: NodeJS.Dict<string | undefined>): Env {
  const nodeEnv = source.NODE_ENV ?? "development"
  if (!isNodeEnv(nodeEnv)) {
    throw new Error("NODE_ENV must be development, test, or production")
  }

  const jwtSecret = source.JWT_SECRET ?? ""
  if (!jwtSecret) {
    throw new Error("JWT_SECRET is required")
  }
  if (jwtSecret.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters")
  }

  const databaseUrl = source.DATABASE_URL ?? ""
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required")
  }
  if (!databaseUrl.startsWith("postgres")) {
    throw new Error("DATABASE_URL must be a postgres URL")
  }

  const corsOrigin = (source.CORS_ORIGIN ?? "").replace(/\/$/, "")
  if (!corsOrigin) {
    throw new Error("CORS_ORIGIN is required")
  }

  const portRaw = source.PORT ?? "3000"
  const port = Number(portRaw)
  if (!Number.isFinite(port) || port < 0) {
    throw new Error("PORT must be a number")
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: source.JWT_EXPIRES_IN ?? "1d",
    CORS_ORIGIN: corsOrigin,
    UPLOADS_DIR: source.UPLOADS_DIR ?? "uploads/receipts",
    AVATARS_DIR: source.AVATARS_DIR ?? "uploads/avatars",
  }
}

export const env = parseEnv(process.env)
