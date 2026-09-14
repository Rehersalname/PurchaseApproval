import type { Request } from "express"
import { body, param } from "express-validator"
import { ROLES } from "../types/role"
import { imageMatchesDeclaredMime } from "../utils/image-bytes"
import { HttpError } from "../utils/http-error"
import { pageQueryValidators } from "./pagination.validators"

export const listUserValidators = [...pageQueryValidators]

const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"]
const MAX_AVATAR_BYTES = 5 * 1024 * 1024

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

export const changeOwnPasswordValidators = [
  body("currentPassword")
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.passwordRequired")),
  body("newPassword")
    .isLength({ min: 8 })
    .withMessage((_value, { req }) => req.t("validation.passwordMin")),
]

export const resetUserPasswordValidators = [
  param("id").notEmpty(),
  body("password")
    .isLength({ min: 8 })
    .withMessage((_value, { req }) => req.t("validation.passwordMin")),
]

export const userIdParamValidators = [param("id").notEmpty()]

export const avatarValidators = [
  (req: Request, _res: unknown, next: (err?: unknown) => void) => {
    const file = req.file
    if (!file) {
      next(
        new HttpError(422, "VALIDATION_ERROR", [
          { path: "avatar", msg: req.t("validation.avatarRequired") },
        ]),
      )
      return
    }
    if (!AVATAR_MIME_TYPES.includes(file.mimetype) || !imageMatchesDeclaredMime(file)) {
      next(
        new HttpError(422, "VALIDATION_ERROR", [
          { path: "avatar", msg: req.t("validation.avatarTypeInvalid") },
        ]),
      )
      return
    }
    if (file.size > MAX_AVATAR_BYTES) {
      next(
        new HttpError(422, "VALIDATION_ERROR", [
          { path: "avatar", msg: req.t("validation.avatarTooLarge") },
        ]),
      )
      return
    }
    next()
  },
]
