import type { RequestHandler } from "express"
import { assertActiveUser } from "../services/auth.service"
import { HttpError } from "../utils/http-error"
import { verifyAccessToken } from "../utils/jwt"

const authenticateHandler: RequestHandler = async (req, _res, next) => {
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
    const role = await assertActiveUser(payload.sub)
    req.userId = payload.sub
    req.role = role
    next()
  } catch (error) {
    next(error)
  }
}

export const authenticate = Object.assign(authenticateHandler, {
  isAuthenticate: true as const,
})
