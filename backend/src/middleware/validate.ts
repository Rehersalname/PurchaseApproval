import type { RequestHandler } from "express"
import { validationResult } from "express-validator"
import { HttpError } from "../utils/http-error"

export const validate: RequestHandler = (req, _res, next) => {
  const result = validationResult(req)
  if (!result.isEmpty()) {
    next(new HttpError(422, "VALIDATION_ERROR", result.array()))
    return
  }
  next()
}
