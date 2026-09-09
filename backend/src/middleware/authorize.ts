import type { RequestHandler } from "express"
import type { Role } from "../types/role"
import { HttpError } from "../utils/http-error"

export function authorize(...allowed: Role[]): RequestHandler {
  const handler: RequestHandler = (req, _res, next) => {
    if (!req.userId || !req.role) {
      next(new HttpError(401, "UNAUTHORIZED"))
      return
    }
    if (!allowed.includes(req.role)) {
      next(new HttpError(403, "FORBIDDEN"))
      return
    }
    next()
  }
  return Object.assign(handler, { isAuthorize: true as const, allowed })
}
