import rateLimit from "express-rate-limit"
import { env } from "../config/env"
import { HttpError } from "../utils/http-error"

const AUTH_WINDOW_MS = 15 * 60 * 1000
const AUTH_MAX = 20

export function createAuthRateLimit(options?: { max?: number; windowMs?: number }) {
  return rateLimit({
    windowMs: options?.windowMs ?? AUTH_WINDOW_MS,
    max: options?.max ?? (env.NODE_ENV === "test" ? 10_000 : AUTH_MAX),
    standardHeaders: true,
    legacyHeaders: false,
    validate: { trustProxy: false, xForwardedForHeader: false },
    handler: (_req, _res, next) => {
      next(new HttpError(429, "TOO_MANY_REQUESTS"))
    },
  })
}

export const authRateLimit = createAuthRateLimit()
