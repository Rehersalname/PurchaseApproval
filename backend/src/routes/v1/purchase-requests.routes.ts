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
  proposalPhotoFileValidators,
  patchPurchaseRequestValidators,
  receiptValidators,
  proposalPhotoValidators,
  refuseValidators,
  reviewValidators,
  varianceAcknowledgeValidators,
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
  authorize("OPERATION_MANAGER"),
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
  authorize("OPERATION_MANAGER"),
  patchPurchaseRequestValidators,
  validate,
  purchaseRequestsController.patch,
)

purchaseRequestsRouter.post(
  "/:id/submit",
  authenticate,
  authorize("OPERATION_MANAGER"),
  idParamValidators,
  validate,
  purchaseRequestsController.submit,
)

purchaseRequestsRouter.post(
  "/:id/withdraw",
  authenticate,
  authorize("OPERATION_MANAGER"),
  idParamValidators,
  validate,
  purchaseRequestsController.withdraw,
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
  "/:id/finance-review",
  authenticate,
  authorize("FINANCE_MANAGER"),
  reviewValidators,
  validate,
  purchaseRequestsController.financeReview,
)

purchaseRequestsRouter.post(
  "/:id/refuse",
  authenticate,
  authorize("PURCHASING"),
  refuseValidators,
  validate,
  purchaseRequestsController.purchasingRefuse,
)

purchaseRequestsRouter.post(
  "/:id/variance-acknowledge",
  authenticate,
  authorize("BOSS", "FINANCE_MANAGER"),
  varianceAcknowledgeValidators,
  validate,
  purchaseRequestsController.varianceAcknowledge,
)

purchaseRequestsRouter.post(
  "/:id/receipt",
  authenticate,
  authorize("PURCHASING"),
  receiptUpload.array("receipt", 5),
  receiptValidators,
  validate,
  purchaseRequestsController.logReceipt,
)

purchaseRequestsRouter.post(
  "/:id/proposal-photos",
  authenticate,
  authorize("OPERATION_MANAGER"),
  receiptUpload.array("photo", 5),
  proposalPhotoValidators,
  validate,
  purchaseRequestsController.replaceProposalPhotos,
)

purchaseRequestsRouter.get(
  "/:id/proposal-photos/:photoId/file",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  proposalPhotoFileValidators,
  validate,
  purchaseRequestsController.proposalPhotoFile,
)

purchaseRequestsRouter.get(
  "/:id/receipts/:receiptId/file",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  receiptFileValidators,
  validate,
  purchaseRequestsController.receiptFile,
)
