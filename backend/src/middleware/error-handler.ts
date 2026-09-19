import type { ErrorRequestHandler, Request } from "express"
import multer from "multer"
import { HttpError } from "../utils/http-error"

function t(req: Request, key: string, fallback: string) {
  if (typeof req.t !== "function") {
    return fallback
  }
  const translated = req.t(key)
  return translated === key ? fallback : translated
}

function multerFieldPath(field?: string): string {
  return field === "avatar" || field === "receipt" || field === "photo"
    ? field
    : (field ?? "file")
}

function multerTooLargeMessage(req: Request, field?: string): string {
  if (field === "avatar") {
    return t(req, "validation.avatarTooLarge", "Profile picture must be 5 MB or smaller")
  }
  if (field === "photo") {
    return t(req, "validation.proposalPhotoTooLarge", "Proposal photo must be 5 MB or smaller")
  }
  return t(req, "validation.receiptTooLarge", "Receipt must be 5 MB or smaller")
}

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof multer.MulterError) {
    const fieldPath = multerFieldPath(err.field)
    if (err.code === "LIMIT_FILE_SIZE") {
      res.status(422).json({
        error: {
          code: "VALIDATION_ERROR",
          message: t(req, "errors.VALIDATION_ERROR", "Request validation failed"),
          details: [{ path: fieldPath, msg: multerTooLargeMessage(req, err.field) }],
        },
      })
      return
    }
    res.status(422).json({
      error: {
        code: "VALIDATION_ERROR",
        message: t(req, "errors.VALIDATION_ERROR", "Request validation failed"),
        details: [{ path: fieldPath, msg: err.message }],
      },
    })
    return
  }

  if (err instanceof HttpError) {
    const message = t(req, `errors.${err.code}`, err.code)
    const body: { error: { code: string; message: string; details?: unknown } } = {
      error: { code: err.code, message },
    }
    if (err.details !== undefined) {
      body.error.details = err.details
    }
    res.status(err.statusCode).json(body)
    return
  }

  if (err instanceof SyntaxError && "body" in err) {
    res.status(400).json({
      error: {
        code: "BAD_REQUEST",
        message: t(req, "errors.BAD_REQUEST", "Bad request"),
      },
    })
    return
  }

  console.error(err)
  res.status(500).json({
    error: {
      code: "INTERNAL_ERROR",
      message: t(req, "errors.INTERNAL_ERROR", "Internal server error"),
    },
  })
}
