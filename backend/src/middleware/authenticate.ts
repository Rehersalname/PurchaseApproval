import type { RequestHandler } from "express"
import { HttpError } from "../utils/http-error"
import { verifyAccessToken } from "../utils/jwt"

const authenticateHandler: RequestHandler = (req, _res, next) => {
  const header = req.headers.authorization
  if (!header || !header.startsWith("Bearer ")) {
    next(new HttpError(401, "UNAUTHORIZED"))
    return
  }
  const token = header.slice("Bearer ".length).trim()
  if (!token) {
    next(new HttpError(401, "UNAUTHORIZED"))
    return
  }
  try {
    const payload = verifyAccessToken(token)
    req.userId = payload.sub
    req.role = payload.role
    next()
  } catch (error) {
    next(error)
  }
}

export const authenticate = Object.assign(authenticateHandler, {
  isAuthenticate: true as const,
})
