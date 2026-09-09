import { Router } from "express"
import * as financeController from "../../controllers/finance.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import {
  financePeriodValidators,
  patchAccountValidators,
} from "../../validators/finance.validators"

export const financeRouter = Router()

financeRouter.get(
  "/summary",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  financeController.summary,
)

financeRouter.get(
  "/ledger",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  financeController.ledger,
)

financeRouter.get(
  "/reports/export",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  financePeriodValidators,
  validate,
  financeController.exportReports,
)

financeRouter.get(
  "/reports",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  financePeriodValidators,
  validate,
  financeController.reports,
)

financeRouter.get(
  "/accounts",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  financeController.listAccounts,
)

financeRouter.patch(
  "/accounts/:id",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  patchAccountValidators,
  validate,
  financeController.patchAccount,
)
