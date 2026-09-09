import { body, param, query } from "express-validator"

export const financePeriodValidators = [
  query("from").optional().isISO8601(),
  query("to").optional().isISO8601(),
]

export const patchAccountValidators = [
  param("id").notEmpty(),
  body("openingBalance")
    .isFloat({ min: 0 })
    .withMessage((_value, { req }) => req.t("validation.openingBalanceInvalid"))
    .toFloat(),
]
