import { Router } from "express"
import multer from "multer"
import * as purchaseRequestsController from "../../controllers/purchase-requests.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import {
  createPurchaseRequestValidators,
  idParamValidators,
  listPurchaseRequestValidators,
  receiptFileValidators,
  manualReviewValidators,
  patchPurchaseRequestValidators,
  receiptValidators,
  reviewValidators,
} from "../../validators/purchase-request.validators"

export const purchaseRequestsRouter = Router()

const receiptUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
})

purchaseRequestsRouter.get(
  "/",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  listPurchaseRequestValidators,
  validate,
  purchaseRequestsController.list,
)

purchaseRequestsRouter.get(
  "/export",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  listPurchaseRequestValidators,
  validate,
  purchaseRequestsController.exportCsv,
)

purchaseRequestsRouter.post(
  "/",
  authenticate,
  authorize("BUYER"),
  createPurchaseRequestValidators,
  validate,
  purchaseRequestsController.create,
)

purchaseRequestsRouter.get(
  "/:id",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  idParamValidators,
  validate,
  purchaseRequestsController.getById,
)

purchaseRequestsRouter.patch(
  "/:id",
  authenticate,
  authorize("BUYER"),
  patchPurchaseRequestValidators,
  validate,
  purchaseRequestsController.patch,
)

purchaseRequestsRouter.post(
  "/:id/submit",
  authenticate,
  authorize("BUYER"),
  idParamValidators,
  validate,
  purchaseRequestsController.submit,
)

purchaseRequestsRouter.post(
  "/:id/manager-review",
  authenticate,
  authorize("MANAGER"),
  reviewValidators,
  validate,
  purchaseRequestsController.managerReview,
)

purchaseRequestsRouter.post(
  "/:id/boss-review",
  authenticate,
  authorize("BOSS"),
  reviewValidators,
  validate,
  purchaseRequestsController.bossReview,
)

purchaseRequestsRouter.post(
  "/:id/receipt",
  authenticate,
  authorize("BUYER"),
  receiptUpload.array("receipt", 5),
  receiptValidators,
  validate,
  purchaseRequestsController.logReceipt,
)

purchaseRequestsRouter.get(
  "/:id/receipts/:receiptId/file",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  receiptFileValidators,
  validate,
  purchaseRequestsController.receiptFile,
)

purchaseRequestsRouter.post(
  "/:id/manual-review",
  authenticate,
  authorize("MANAGER"),
  manualReviewValidators,
  validate,
  purchaseRequestsController.manualReview,
)
