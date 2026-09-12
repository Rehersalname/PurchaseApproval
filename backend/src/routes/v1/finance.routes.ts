import { Router } from "express"
import * as financeController from "../../controllers/finance.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import { financePeriodValidators } from "../../validators/finance.validators"

export const financeRouter = Router()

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
