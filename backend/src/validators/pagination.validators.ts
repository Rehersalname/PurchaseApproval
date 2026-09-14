import { query } from "express-validator"

export const pageQueryValidators = [
  query("limit").optional().isInt({ min: 1, max: 100 }).toInt(),
  query("cursor").optional().isString().trim().notEmpty(),
]
