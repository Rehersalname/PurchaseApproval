import type { RequestHandler } from "express"
import { HttpError } from "../utils/http-error"

const busy = new Set<string>()

export function exclusiveUserAction(kind: string): RequestHandler {
  return (req, res, next) => {
    const userId = req.userId
    if (!userId) {
      next(new HttpError(401, "UNAUTHORIZED"))
      return
    }
    const key = `${kind}:${userId}`
    if (busy.has(key)) {
      next(new HttpError(409, "CONFLICT"))
      return
    }
    busy.add(key)
    const release = () => {
      busy.delete(key)
    }
    res.once("finish", release)
    res.once("close", release)
    next()
  }
}
