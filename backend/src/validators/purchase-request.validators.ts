import type { Request } from "express"
import { body, param, query } from "express-validator"
import { detectImageMime } from "../utils/image-bytes"
import { HttpError } from "../utils/http-error"
import { pageQueryValidators } from "./pagination.validators"

const MAX_RECEIPT_BYTES = 5 * 1024 * 1024

export const createPurchaseRequestValidators = [
  body("title")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.titleRequired")),
  body("budgetAmount")
    .isFloat({ min: 0 })
    .withMessage((_value, { req }) => req.t("validation.budgetAmountInvalid"))
    .toFloat(),
  body("description").optional({ nullable: true }).isString(),
  body("currency")
    .optional()
    .isIn(["MMK"])
    .withMessage((_value, { req }) => req.t("validation.currencyInvalid")),
  body("submit").optional().isBoolean().toBoolean(),
  body("outletId")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.outletRequired")),
]

export const patchPurchaseRequestValidators = [
  param("id").notEmpty(),
  body("title")
    .optional()
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.titleRequired")),
  body("budgetAmount")
    .optional()
    .isFloat({ min: 0 })
    .withMessage((_value, { req }) => req.t("validation.budgetAmountInvalid"))
    .toFloat(),
  body("description").optional({ nullable: true }).isString(),
  body("currency")
    .optional()
    .isIn(["MMK"])
    .withMessage((_value, { req }) => req.t("validation.currencyInvalid")),
  body("outletId")
    .optional()
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.outletRequired")),
]

export const idParamValidators = [param("id").notEmpty()]

export const receiptFileValidators = [
  param("id").notEmpty(),
  param("receiptId").notEmpty(),
]

export const proposalPhotoFileValidators = [
  param("id").notEmpty(),
  param("photoId").notEmpty(),
]

export const reviewValidators = [
  param("id").notEmpty(),
  body("decision")
    .isIn(["APPROVE", "REJECT"])
    .withMessage((_value, { req }) => req.t("validation.decisionInvalid")),
  body("note").optional({ nullable: true }).isString(),
]

export const refuseValidators = [
  param("id").notEmpty(),
  body("note")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.noteRequired")),
]

export const varianceAcknowledgeValidators = [
  param("id").notEmpty(),
  body("note")
    .trim()
    .notEmpty()
    .withMessage((_value, { req }) => req.t("validation.noteRequired")),
]

export const listPurchaseRequestValidators = [
  query("status").optional().isString(),
  query("submitterId").optional().isString(),
  query("createdFrom").optional().isISO8601(),
  query("createdTo").optional().isISO8601(),
  query("updatedFrom").optional().isISO8601(),
  query("updatedTo").optional().isISO8601(),
  query("closedFrom").optional().isISO8601(),
  query("closedTo").optional().isISO8601(),
  ...pageQueryValidators,
]

function imageFilesValidator(field: "receipt" | "photo") {
  const messages = {
    receipt: {
      required: "validation.receiptRequired",
      count: "validation.receiptCountInvalid",
      type: "validation.receiptTypeInvalid",
      tooLarge: "validation.receiptTooLarge",
    },
    photo: {
      required: "validation.proposalPhotoRequired",
      count: "validation.proposalPhotoCountInvalid",
      type: "validation.proposalPhotoTypeInvalid",
      tooLarge: "validation.proposalPhotoTooLarge",
    },
  } as const
  const copy = messages[field]
  return (req: Request, _res: unknown, next: (err?: unknown) => void) => {
    const files = Array.isArray(req.files) ? req.files : []
    if (files.length < 1 || files.length > 5) {
      next(
        new HttpError(422, "VALIDATION_ERROR", [
          {
            path: field,
            msg:
              files.length === 0
                ? req.t(copy.required)
                : req.t(copy.count),
          },
        ]),
      )
      return
    }
    for (const file of files) {
      const detected = file.buffer ? detectImageMime(file.buffer) : null
      if (!detected) {
        next(
          new HttpError(422, "VALIDATION_ERROR", [
            { path: field, msg: req.t(copy.type) },
          ]),
        )
        return
      }
      // Prefer magic-byte MIME; browsers sometimes send image/jpg or an empty type.
      file.mimetype = detected
      if (file.size > MAX_RECEIPT_BYTES) {
        next(
          new HttpError(422, "VALIDATION_ERROR", [
            { path: field, msg: req.t(copy.tooLarge) },
          ]),
        )
        return
      }
    }
    next()
  }
}

export const receiptValidators = [
  param("id").notEmpty(),
  body("amount")
    .isFloat({ min: 0 })
    .withMessage((_value, { req }) => req.t("validation.amountInvalid"))
    .toFloat(),
  imageFilesValidator("receipt"),
]

export const proposalPhotoValidators = [
  param("id").notEmpty(),
  imageFilesValidator("photo"),
]
