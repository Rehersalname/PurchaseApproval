import { body } from "express-validator"

export const loginValidators = [
  body("email")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.emailRequired"))
    .isEmail()
    .withMessage((_value, { req }) => req.t("validation.emailInvalid")),
  body("password")
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.passwordRequired")),
]
