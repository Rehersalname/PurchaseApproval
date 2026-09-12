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
  DIRECT_URL: string
  JWT_SECRET: string
  JWT_EXPIRES_IN: string
  CORS_ORIGIN: string
  UPLOADS_DIR: string
  AVATARS_DIR: string
  FILE_STORAGE: "local" | "supabase"
  SUPABASE_URL: string
  SUPABASE_SERVICE_ROLE_KEY: string
  SUPABASE_RECEIPTS_BUCKET: string
  SUPABASE_AVATARS_BUCKET: string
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

  const databaseUrl = (source.DATABASE_URL ?? "").trim()
  if (!databaseUrl) {
    throw new Error("DATABASE_URL is required")
  }
  if (!databaseUrl.startsWith("postgres")) {
    throw new Error("DATABASE_URL must be a postgres URL")
  }

  const directUrl = (source.DIRECT_URL ?? "").trim()
  if (nodeEnv === "production") {
    if (!directUrl) {
      throw new Error("DIRECT_URL is required in production")
    }
    if (!directUrl.startsWith("postgres")) {
      throw new Error("DIRECT_URL must be a postgres URL")
    }
  } else if (directUrl && !directUrl.startsWith("postgres")) {
    throw new Error("DIRECT_URL must be a postgres URL")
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

  const fileStorageRaw = (source.FILE_STORAGE ?? "local").trim()
  if (fileStorageRaw !== "local" && fileStorageRaw !== "supabase") {
    throw new Error("FILE_STORAGE must be local or supabase")
  }
  const supabaseUrl = (source.SUPABASE_URL ?? "").trim()
  const supabaseServiceRoleKey = (source.SUPABASE_SERVICE_ROLE_KEY ?? "").trim()
  const receiptsBucket = (source.SUPABASE_RECEIPTS_BUCKET ?? "receipts").trim()
  const avatarsBucket = (source.SUPABASE_AVATARS_BUCKET ?? "avatars").trim()
  if (fileStorageRaw === "supabase") {
    if (!supabaseUrl) {
      throw new Error("SUPABASE_URL is required when FILE_STORAGE=supabase")
    }
    if (!supabaseServiceRoleKey) {
      throw new Error("SUPABASE_SERVICE_ROLE_KEY is required when FILE_STORAGE=supabase")
    }
    if (!receiptsBucket) {
      throw new Error("SUPABASE_RECEIPTS_BUCKET is required when FILE_STORAGE=supabase")
    }
    if (!avatarsBucket) {
      throw new Error("SUPABASE_AVATARS_BUCKET is required when FILE_STORAGE=supabase")
    }
  }

  return {
    NODE_ENV: nodeEnv,
    PORT: port,
    DATABASE_URL: databaseUrl,
    DIRECT_URL: directUrl,
    JWT_SECRET: jwtSecret,
    JWT_EXPIRES_IN: source.JWT_EXPIRES_IN ?? "1d",
    CORS_ORIGIN: corsOrigin,
    UPLOADS_DIR: source.UPLOADS_DIR ?? "uploads/receipts",
    AVATARS_DIR: source.AVATARS_DIR ?? "uploads/avatars",
    FILE_STORAGE: fileStorageRaw,
    SUPABASE_URL: supabaseUrl,
    SUPABASE_SERVICE_ROLE_KEY: supabaseServiceRoleKey,
    SUPABASE_RECEIPTS_BUCKET: receiptsBucket || "receipts",
    SUPABASE_AVATARS_BUCKET: avatarsBucket || "avatars",
  }
}

export const env = parseEnv(process.env)
