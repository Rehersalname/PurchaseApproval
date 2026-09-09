import { body, param } from "express-validator"
import { ROLES } from "../types/role"

export const createUserValidators = [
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
  body("role")
    .isIn([...ROLES])
    .withMessage((_value, { req }) => req.t("validation.roleInvalid")),
]

export const patchUserValidators = [
  param("id").notEmpty(),
  body("name")
    .optional()
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.nameRequired")),
  body("role")
    .optional()
    .isIn([...ROLES])
    .withMessage((_value, { req }) => req.t("validation.roleInvalid")),
  body("isActive").optional().isBoolean(),
]
