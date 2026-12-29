import { Router } from "express"
import * as reportsController from "../../controllers/reports.controller"
import { authenticate } from "../../middleware/authenticate"
import { authorize } from "../../middleware/authorize"
import { validate } from "../../middleware/validate"
import { AUTHENTICATED_ROLES } from "../../types/role"
import { reportsPeriodValidators } from "../../validators/reports.validators"

export const reportsRouter = Router()

reportsRouter.get(
  "/export",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  reportsPeriodValidators,
  validate,
  reportsController.exportReports,
)

reportsRouter.get(
  "/",
  authenticate,
  authorize(...AUTHENTICATED_ROLES),
  reportsPeriodValidators,
  validate,
  reportsController.reports,
)
