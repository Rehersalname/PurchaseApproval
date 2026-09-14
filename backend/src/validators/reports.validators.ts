import { query } from "express-validator"

export const reportsPeriodValidators = [
  query("from").notEmpty().isISO8601(),
  query("to").notEmpty().isISO8601(),
]
