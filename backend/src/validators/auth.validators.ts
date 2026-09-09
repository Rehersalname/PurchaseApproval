import { body } from "express-validator"

export const registerValidators = [
  body("name")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.nameRequired")),
  body("email")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.emailRequired"))
    .isEmail()
    .withMessage((_value, { req }) => req.t("validation.emailInvalid"))
    .normalizeEmail(),
  body("password")
    .isLength({ min: 8 })
    .withMessage((_value, { req }) => req.t("validation.passwordMin")),
]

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
