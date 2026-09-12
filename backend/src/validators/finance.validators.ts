import { query } from "express-validator"

export const financePeriodValidators = [
  query("from").optional().isISO8601(),
  query("to").optional().isISO8601(),
]
