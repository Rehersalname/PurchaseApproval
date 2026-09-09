import jwt, { type SignOptions } from "jsonwebtoken"
import { env } from "../config/env"
import type { Role } from "../types/role"
import { HttpError } from "./http-error"

export type AccessTokenPayload = {
  sub: string
  role: Role
}

export function signAccessToken(
  payload: AccessTokenPayload,
  overrides?: { expiresIn?: SignOptions["expiresIn"] },
): string {
  const options: SignOptions = {
    expiresIn: (overrides?.expiresIn ?? env.JWT_EXPIRES_IN) as SignOptions["expiresIn"],
  }
  return jwt.sign(payload, env.JWT_SECRET, options)
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET)
    if (typeof decoded !== "object" || decoded === null) {
      throw new HttpError(401, "UNAUTHORIZED")
    }
    const sub = "sub" in decoded ? decoded.sub : undefined
    const role = "role" in decoded ? decoded.role : undefined
    if (typeof sub !== "string" || typeof role !== "string") {
      throw new HttpError(401, "UNAUTHORIZED")
    }
    return { sub, role: role as Role }
  } catch (error) {
    if (error instanceof HttpError) {
      throw error
    }
    throw new HttpError(401, "UNAUTHORIZED")
  }
}
