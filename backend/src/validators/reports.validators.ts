import { query } from "express-validator"

export const reportsPeriodValidators = [
  query("from").optional().isISO8601(),
  query("to").optional().isISO8601(),
]
